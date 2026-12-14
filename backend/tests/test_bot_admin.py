"""pytest suite for `/admin` dashboard, broadcast FSM and telemetry bridge.

Covers `AdminFilter` denial, `get_admin_stats`, throttled broadcast with blocked
riders, and Mini App `app_name` routing.
"""

from __future__ import annotations

import asyncio
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest
from aiogram.exceptions import TelegramForbiddenError

TESTS_DIR = Path(__file__).resolve().parent
sys.path[:0] = [str(TESTS_DIR), str(TESTS_DIR.parent)]
TEST_DB = TESTS_DIR.parent / "velogarage_bot_admin_test.db"
os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{TEST_DB.as_posix()}"
os.environ.update(
    BOT_TOKEN="", ADMIN_CHAT_ID="0", ADMIN_TELEGRAM_ID="0", ADMIN_IDS="424242"
)

from httpx import ASGITransport, AsyncClient  # noqa: E402
from moderation_helpers import FakeApi  # noqa: E402
from sqlalchemy import select  # noqa: E402

from app.api.telemetry_rate_limit import reset_rate_limiter  # noqa: E402
from app.bot import broadcast_worker as broadcast  # noqa: E402
from app.bot import keyboards, texts  # noqa: E402
from app.bot.handlers_admin import AdminFilter  # noqa: E402
from app.bot.models import BotEvent, BotUser  # noqa: E402
from app.bot.repository import get_admin_stats  # noqa: E402
from app.bot.webhook import dispatch_update  # noqa: E402
from app.core.config import settings  # noqa: E402
from app.db.session import AsyncSessionLocal, Base, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models.telemetry import TelemetryEvent  # noqa: E402

ADMIN_ID, STRANGER_ID = 424242, 777
EVENTS_URL = "/api/v1/events"


def message(text: str, sender_id: int = ADMIN_ID) -> dict:
    """A private-chat update as Telegram delivers it."""
    return {"message": {"message_id": 1, "text": text, "from": {"id": sender_id},
                        "chat": {"id": sender_id, "type": "private"}}}


def callback(data: str, sender_id: int = ADMIN_ID) -> dict:
    """A `callback_query` update for an `admin:*` / `bcast:*` button."""
    return {"update_id": 1, "callback_query": {
        "id": "cb-admin", "from": {"id": sender_id}, "data": data,
        "message": {"message_id": 2, "chat": {"id": sender_id, "type": "private"}}}}


def dispatch(update: dict, api: FakeApi) -> str:
    """Route one update through the real webhook dispatcher."""
    async def _run() -> str:
        async with AsyncSessionLocal() as db:
            return await dispatch_update(update, api, db)

    return asyncio.run(_run())


def bot_events() -> list[BotEvent]:
    """Every hub event in insertion order."""
    async def _run() -> list[BotEvent]:
        async with AsyncSessionLocal() as db:
            return list((await db.scalars(select(BotEvent).order_by(BotEvent.id))).all())

    return asyncio.run(_run())


def bot_users() -> dict[int, bool]:
    """`user_id -> is_blocked` for every stored rider."""
    async def _run() -> dict[int, bool]:
        async with AsyncSessionLocal() as db:
            rows = (await db.scalars(select(BotUser))).all()
            return {row.user_id: row.is_blocked for row in rows}

    return asyncio.run(_run())


def seed(users: list[BotUser], events: list = (), mini: list = ()) -> None:
    """Insert hub rows and Mini App telemetry rows in one transaction."""
    async def _run() -> None:
        async with AsyncSessionLocal() as db:
            db.add_all(users)
            db.add_all(list(events))
            db.add_all(list(mini))
            await db.commit()

    asyncio.run(_run())


def post_event(payload: dict, headers: dict | None = None) -> int:
    """POST one mini-app event and return the status code."""
    async def _run() -> int:
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://testserver"
        ) as http:
            response = await http.post(EVENTS_URL, json=payload, headers=headers or {})
            return response.status_code

    return asyncio.run(_run())


@pytest.fixture(autouse=True)
def _fresh_state(monkeypatch: pytest.MonkeyPatch):
    """Empty hub / telemetry tables, a private admin and no broadcast drafts."""
    monkeypatch.setattr(settings, "BOT_TOKEN", "")
    monkeypatch.setattr(settings, "ADMIN_CHAT_ID", 0)
    monkeypatch.setattr(settings, "ADMIN_IDS", str(ADMIN_ID))
    reset_rate_limiter()
    broadcast.reset_broadcasts_for_tests()

    async def _reset() -> None:
        await engine.dispose()
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
            await conn.execute(BotEvent.__table__.delete())
            await conn.execute(BotUser.__table__.delete())
            await conn.execute(TelemetryEvent.__table__.delete())

    asyncio.run(_reset())
    yield
    reset_rate_limiter()
    broadcast.reset_broadcasts_for_tests()


def test_admin_filter_and_menu_protect_every_route() -> None:
    """`AdminFilter` denies strangers; `/admin` is silent for them, a menu for us."""
    guard = AdminFilter(lambda: (ADMIN_ID, ADMIN_ID + 1))
    assert guard(ADMIN_ID) and guard(ADMIN_ID + 1)
    assert not guard(STRANGER_ID) and not guard(None)
    api = FakeApi()
    assert dispatch(message("/admin", STRANGER_ID), api) == "admin_forbidden"
    assert api.calls == []
    api = FakeApi()
    assert dispatch(message("/admin"), api) == "admin_menu"
    menu = api.payloads("sendMessage")[0]
    assert menu["text"] == texts.ADMIN_MENU_TEXT
    rows = menu["reply_markup"]["inline_keyboard"]
    assert [row[0]["callback_data"] for row in rows] == [
        keyboards.ADMIN_STATS_CALLBACK, keyboards.ADMIN_BROADCAST_CALLBACK]
    api = FakeApi()
    assert dispatch(callback("admin:stats", STRANGER_ID), api) == "admin_forbidden"
    assert api.payloads("sendMessage") == []
    assert api.payloads("answerCallbackQuery")[0]["text"] == texts.ADMIN_ACCESS_DENIED


def test_get_admin_stats_aggregates_users_events_and_mini_app() -> None:
    """Audience windows, top channels, 7 d / 30 d hub events and app activity."""
    now = datetime.now(timezone.utc)

    def user(uid, ref, days, blocked=False):
        stamp = now - timedelta(days=days)
        return BotUser(user_id=uid, ref_source=ref, created_at=stamp,
                       last_active_at=stamp, is_blocked=blocked)

    def event(name, uid, days=0):
        return BotEvent(user_id=uid, event_name=name,
                        created_at=now - timedelta(days=days))

    def app_open(days):
        return TelemetryEvent(event_name="app_open",
                              created_at=now - timedelta(days=days))

    seed([user(1, "campaign_a", .1), user(2, "campaign_a", 3), user(3, None, 20),
          user(4, "campaign_b", 40, True), user(5, "campaign_c", 40)],
         [event("bot_start", 1), event("bot_start", 2, 20),
          event("open_app_pressure", 2, 3), event("click_community_group", 3, 20),
          event("donation_success", 4, 40)],
         [app_open(2), app_open(20)])

    async def _stats():
        async with AsyncSessionLocal() as db:
            return await get_admin_stats(db)

    stats = asyncio.run(_stats())
    assert stats["users"] == {"total": 5, "active_24h": 1, "active_7d": 2,
                              "active_30d": 3, "blocked": 1}
    assert stats["ref_sources"][0] == {"source": "campaign_a", "users": 2}
    assert {row["source"]: row["users"] for row in stats["ref_sources"]} == {
        "campaign_a": 2, "(direct)": 1, "campaign_b": 1, "campaign_c": 1}
    week, month = stats["events"]["last_7d"], stats["events"]["last_30d"]
    assert (week["bot_start"], week["open_app_pressure"]) == (1, 1)
    assert week["donation_success"] == 0
    assert (month["bot_start"], month["click_community_group"]) == (2, 1)
    assert month["donation_success"] == 0
    assert stats["mini_app"] == {"last_7d": 1, "last_30d": 2}


class BlockingApi:
    """Records sends and rejects one rider exactly like a blocked bot."""
    def __init__(self, blocked_id: int) -> None:
        self.blocked_id = blocked_id
        self.calls: list[tuple[str, dict]] = []
    async def __call__(self, method: str, payload: dict) -> dict:
        self.calls.append((method, dict(payload)))
        if payload["chat_id"] == self.blocked_id:
            raise TelegramForbiddenError("sendMessage", "Forbidden: bot was blocked")
        return {"ok": True}


def test_broadcast_throttles_and_marks_blocked_users() -> None:
    """0.05 s between sends; a 403 marks the rider and lands in the report."""
    now = datetime.now(timezone.utc)
    seed([BotUser(user_id=uid, created_at=now, last_active_at=now) for uid in (1, 2, 3)])
    assert broadcast.BROADCAST_DELAY_SECONDS == 0.05
    assert broadcast.split_button_line("Открыть | http://insecure") is None
    assert broadcast.split_button_line("Открыть | https://example.com/") == (
        "Открыть", "https://example.com/")
    draft = broadcast.BroadcastDraft(
        text="Привет", button_text="Открыть", button_url="https://example.com/")
    sleeps: list[float] = []
    async def _sleep(seconds):
        sleeps.append(seconds)

    async def _run():
        async with AsyncSessionLocal() as db:
            return await broadcast.deliver_broadcast(
                [1, 2, 3], draft, db, BlockingApi(2), sleep=_sleep)

    result = asyncio.run(_run())
    assert sleeps == [0.05, 0.05]
    assert (result.delivered, result.failed) == (2, 1)
    assert "Delivered: 2 | Blocked/Failed: 1 | Time:" in broadcast.format_report(result)
    assert bot_users() == {1: False, 2: True, 3: False}


def test_telemetry_bridge_maps_app_open_events() -> None:
    """`app_name` picks `open_app_*` (incl. `gears`); other events refresh the rider."""
    assert post_event({"event_name": "app_open", "app_name": "pressure", "user_id": 1000}) == 204
    assert post_event({"event_name": "app_open", "user_id": 1001}) == 204
    assert post_event({"event_name": "app_open", "app_name": "gears", "user_id": 1002}) == 204
    assert post_event({"event_name": "calculate_size", "app_name": "pressure", "user_id": 1003}) == 204
    assert post_event({"event_name": "app_open"}, {"x-telegram-init-data": "dev"}) == 204
    events = [(event.user_id, event.event_name) for event in bot_events()]
    assert (1000, "open_app_pressure") in events and (1001, "open_app_bikesize") in events
    assert (1002, "open_app_gears") in events and (999999, "open_app_bikesize") in events
    assert (1003, "open_app_pressure") not in events
    assert len([name for _, name in events if name.startswith("open_app_")]) == 4
    assert bot_users() == {1000: False, 1001: False, 1002: False, 1003: False, 999999: False}

