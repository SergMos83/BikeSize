"""pytest suite for multi-bot DB attribution, `/admin` metrics and broadcasts.

Companion of ``test_multibot.py`` (which covers the webhook routes and startup
registration). Verifies the idempotent ``bot_events.bot_name`` /
``bot_users.last_bot_name`` / ``bots_seen`` migration, the per-bot dashboard
breakdown and that every broadcast uses the recipient's bot token.
"""

from __future__ import annotations

import asyncio
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest

TESTS_DIR = Path(__file__).resolve().parent
sys.path[:0] = [str(TESTS_DIR), str(TESTS_DIR.parent)]
TEST_DB = TESTS_DIR.parent / "velogarage_multibot_test.db"
os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{TEST_DB.as_posix()}"

from moderation_helpers import FakeApi  # noqa: E402
from sqlalchemy import text as sa_text  # noqa: E402
from sqlalchemy.ext.asyncio import create_async_engine  # noqa: E402

from app.bot import broadcast_worker as broadcast  # noqa: E402
from app.bot.admin_stats_text import format_admin_stats  # noqa: E402
from app.bot.models import BotEvent, BotUser, ensure_bot_tables  # noqa: E402
from app.bot.repository import get_admin_stats  # noqa: E402
from app.core.config import settings  # noqa: E402
from app.db.session import AsyncSessionLocal, Base, engine  # noqa: E402

TPC_TOKEN, BIKEAPP_TOKEN = "111:TPC", "222:BIKEAPP"


@pytest.fixture(autouse=True)
def _multibot_state(monkeypatch: pytest.MonkeyPatch):
    """Both tokens configured and an empty hub schema for every test."""
    monkeypatch.setattr(settings, "BOT_TOKEN", TPC_TOKEN)
    monkeypatch.setattr(settings, "NEW_BOT_TOKEN", BIKEAPP_TOKEN)
    monkeypatch.setattr(settings, "BIKEAPP_BOT_TOKEN", "")

    async def _reset() -> None:
        await engine.dispose()
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
            await conn.execute(BotEvent.__table__.delete())
            await conn.execute(BotUser.__table__.delete())

    asyncio.run(_reset())
    yield


def test_bot_columns_migrate_idempotently(tmp_path: Path) -> None:
    """An old two-column schema gains the multi-bot columns exactly once."""
    migration_db = tmp_path / "multibot_migration.db"
    migration_engine = create_async_engine(
        f"sqlite+aiosqlite:///{migration_db.as_posix()}"
    )

    async def _run() -> tuple[list[str], list[str], set[str]]:
        async with migration_engine.begin() as conn:
            await conn.execute(
                sa_text("CREATE TABLE bot_users (user_id BIGINT PRIMARY KEY)")
            )
            await conn.execute(
                sa_text(
                    "CREATE TABLE bot_events (id INTEGER PRIMARY KEY, "
                    "event_name VARCHAR(50) NOT NULL)"
                )
            )
        first = await ensure_bot_tables(migration_engine)
        second = await ensure_bot_tables(migration_engine)
        async with migration_engine.begin() as conn:
            rows = await conn.execute(sa_text("PRAGMA table_info(bot_events)"))
            events = {row[1] for row in rows.all()}
            rows = await conn.execute(sa_text("PRAGMA table_info(bot_users)"))
            users = {row[1] for row in rows.all()}
        return first, second, {*users, *events}

    first, second, columns = asyncio.run(_run())
    asyncio.run(migration_engine.dispose())
    assert "bot_users.last_bot_name" in first and "bot_users.bots_seen" in first
    assert "bot_events.bot_name" in first and second == []
    assert {"last_bot_name", "bots_seen", "bot_name"} <= columns


def test_upsert_tracks_last_bot_and_unique_bots_seen() -> None:
    """`upsert_bot_user` stores `last_bot_name` and appends each bot once."""
    from app.bot.repository import upsert_bot_user

    async def _run() -> list[str]:
        seen: list[str] = []
        async with AsyncSessionLocal() as db:
            for bot in ("bikeapp", "tpc", "bikeapp"):
                user = await upsert_bot_user(db, 7, None, None, bot_name=bot)
                seen.append(f"{user.last_bot_name}|{user.bots_seen}")
            await db.commit()
        return seen

    assert asyncio.run(_run()) == [
        "bikeapp|bikeapp",
        "tpc|bikeapp,tpc",
        "bikeapp|bikeapp,tpc",
    ]


def test_admin_stats_separate_bots() -> None:
    """Users and 7 d / 30 d events are grouped per bot."""
    now = datetime.now(timezone.utc)

    def user(uid: int, bot: str, seen: str, days: int = 0) -> BotUser:
        stamp = now - timedelta(days=days)
        return BotUser(
            user_id=uid,
            created_at=stamp,
            last_active_at=stamp,
            last_bot_name=bot,
            bots_seen=seen,
        )

    def event(name: str, bot: str, days: int) -> BotEvent:
        return BotEvent(
            event_name=name, bot_name=bot, created_at=now - timedelta(days=days)
        )

    async def _seed() -> None:
        async with AsyncSessionLocal() as db:
            db.add_all(
                [
                    user(1, "tpc", "tpc", 1),
                    user(2, "bikeapp", "tpc,bikeapp", 2),
                    user(3, "tpc", "tpc", 40),
                ]
            )
            db.add_all(
                [
                    event("bot_start", "tpc", 1),
                    event("bot_start", "bikeapp", 2),
                    event("bot_start", "bikeapp", 10),
                    event("click_community_group", "tpc", 40),
                ]
            )
            await db.commit()

    async def _stats() -> dict:
        async with AsyncSessionLocal() as db:
            return await get_admin_stats(db)

    asyncio.run(_seed())
    stats = asyncio.run(_stats())
    assert stats["bots"]["users"] == {"tpc": 2, "bikeapp": 1}
    assert stats["bots"]["last_7d"] == {"tpc": 1, "bikeapp": 1}
    assert stats["bots"]["last_30d"] == {"tpc": 1, "bikeapp": 2}
    text = format_admin_stats(stats)
    assert "🤖 По ботам:" in text
    assert "📅 События 7д: tpc 1 · bikeapp 1" in text


def test_broadcast_uses_the_users_last_bot_token(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Each recipient is sent with the token of `last_bot_name`."""
    now = datetime.now(timezone.utc)

    async def _seed() -> None:
        async with AsyncSessionLocal() as db:
            db.add_all(
                [
                    BotUser(user_id=1, created_at=now, last_active_at=now,
                            last_bot_name="tpc", bots_seen="tpc"),
                    BotUser(user_id=2, created_at=now, last_active_at=now,
                            last_bot_name="bikeapp", bots_seen="tpc,bikeapp"),
                ]
            )
            await db.commit()

    asyncio.run(_seed())
    per_bot = {"tpc": FakeApi(), "bikeapp": FakeApi()}

    async def _run():
        async with AsyncSessionLocal() as db:
            recipients = await broadcast.active_recipients(db)
            result = await broadcast.deliver_broadcast(
                recipients,
                broadcast.BroadcastDraft(text="Привет"),
                db,
                FakeApi(),
                call_api_factory=lambda name: per_bot[name],
                delay=0,
            )
            return recipients, result

    recipients, result = asyncio.run(_run())
    assert recipients == [(1, "tpc"), (2, "bikeapp")]
    assert [p["chat_id"] for p in per_bot["tpc"].payloads("sendMessage")] == [1]
    assert [p["chat_id"] for p in per_bot["bikeapp"].payloads("sendMessage")] == [2]
    assert (result.delivered, result.failed) == (2, 0)

    tokens: list[str] = []
    monkeypatch.setattr(
        broadcast, "make_telegram_caller", lambda token: tokens.append(token) or FakeApi()
    )
    broadcast.bot_caller("bikeapp")
    broadcast.bot_caller("ghost")
    assert tokens == [BIKEAPP_TOKEN, TPC_TOKEN]

