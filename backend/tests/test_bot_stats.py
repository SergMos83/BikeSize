"""pytest suite for the admin-only `/stats` funnel command.

    backend\\.venv\\Scripts\\python.exe -m pytest backend\\tests\\test_bot_stats.py -q

Checks the shared summary service (24 h / 7 d / all-time counters, `%` conversion)
and the `/stats` webhook route: only `ADMIN_TELEGRAM_ID` sees any numbers.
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
TEST_DB = TESTS_DIR.parent / "velogarage_bot_stats_test.db"
os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{TEST_DB.as_posix()}"

from moderation_helpers import FakeApi  # noqa: E402

from app.bot.webhook import dispatch_update  # noqa: E402
from app.core.config import settings  # noqa: E402
from app.db.session import AsyncSessionLocal, Base, engine  # noqa: E402
from app.models.telemetry import TelemetryEvent  # noqa: E402
from app.services.telemetry_summary import (  # noqa: E402
    FUNNEL_EVENT_NAMES,
    build_telemetry_summary,
    format_stats_message,
)

ADMIN_ID, STRANGER_ID = 424242, 777
WINDOWS = ("last_24h", "last_7d", "all_time")


async def _dispatch(update: dict, api: FakeApi) -> str:
    async with AsyncSessionLocal() as db:
        return await dispatch_update(update, api, db)


async def _summary() -> dict[str, dict[str, int]]:
    async with AsyncSessionLocal() as db:
        return await build_telemetry_summary(db)


async def _insert(name: str, stamp: datetime) -> None:
    async with AsyncSessionLocal() as db:
        db.add(TelemetryEvent(event_name=name, created_at=stamp))
        await db.commit()


def dispatch(sender_id: int, api: FakeApi) -> str:
    """Route one `/stats` update from `sender_id` through the real webhook."""
    chat = {"id": sender_id, "type": "private"}
    update = {"message": {"message_id": 7, "text": "/stats", "chat": chat, "from": {"id": sender_id}}}
    return asyncio.run(_dispatch(update, api))


def add_event(name: str, age: timedelta = timedelta()) -> None:
    """Write a row with an explicit timestamp (bypasses the HTTP layer)."""
    asyncio.run(_insert(name, datetime.now(timezone.utc) - age))


@pytest.fixture(autouse=True)
def _fresh_state():
    """Every test starts with an empty `telemetry_events` table."""
    async def _reset() -> None:
        await engine.dispose()
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
            await conn.execute(TelemetryEvent.__table__.delete())

    asyncio.run(_reset())
    yield


def test_summary_counts_every_window_and_conversion() -> None:
    """Criterion 1: 24 h / 7 d / all-time counters and the funnel percentage."""
    assert "🎯 Конверсия в расчёт: 0% · 0% · 0%" in format_stats_message(asyncio.run(_summary()))

    add_event("app_open")
    add_event("app_open")
    add_event("app_open", age=timedelta(days=3))
    add_event("calculate_size")
    add_event("calculate_size", age=timedelta(days=3))
    add_event("slot_click", age=timedelta(days=10))

    data = asyncio.run(_summary())
    assert set(data) == set(WINDOWS) and set(data["all_time"]) == set(FUNNEL_EVENT_NAMES)
    assert [data[window]["app_open"] for window in WINDOWS] == [2, 3, 3]
    assert [data[window]["calculate_size"] for window in WINDOWS] == [1, 2, 2]
    assert [data[window]["donate_clicked"] for window in WINDOWS] == [0, 0, 0]
    assert (data["last_24h"]["slot_click"], data["all_time"]["slot_click"]) == (0, 1)

    text = format_stats_message(data)
    assert "📐 Расчёт размера: 1 · 2 · 2" in text
    assert "🎯 Конверсия в расчёт: 50% · 66.7% · 66.7%" in text


def test_only_admin_receives_stats(monkeypatch: pytest.MonkeyPatch) -> None:
    """Criterion 2: a stranger / unset id gets nothing, the author gets the report."""
    monkeypatch.setattr(settings, "ADMIN_TELEGRAM_ID", ADMIN_ID)
    add_event("app_open")
    add_event("app_open", age=timedelta(days=3))
    add_event("calculate_size", age=timedelta(days=3))

    stranger_api = FakeApi()
    assert dispatch(STRANGER_ID, stranger_api) == "stats_forbidden"
    assert stranger_api.calls == []

    api = FakeApi()
    assert dispatch(ADMIN_ID, api) == "stats"
    sent = api.payloads("sendMessage")
    assert len(sent) == 1 and sent[0]["chat_id"] == ADMIN_ID
    assert "📐 Расчёт размера: 0 · 1 · 1" in sent[0]["text"]
    # 0/1 = 0 %, 1/2 = 50 %, 1/2 = 50 %.
    assert "🎯 Конверсия в расчёт: 0% · 50% · 50%" in sent[0]["text"]

    # Unset (`0`) means "stats off", even for the id the bot owner uses.
    monkeypatch.setattr(settings, "ADMIN_TELEGRAM_ID", 0)
    assert dispatch(ADMIN_ID, FakeApi()) == "stats_forbidden"
