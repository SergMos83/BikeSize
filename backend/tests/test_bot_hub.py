"""pytest suite for the VeloGarage Hub bot layer.

    backend\\\\.venv\\\\Scripts\\\\python.exe -m pytest backend\\\\tests\\\\test_bot_hub.py -q

Covers attribution, the `/start` hub, the `/gear` GearLab tile, community click
and idempotent `ensure_bot_tables`.
"""

from __future__ import annotations

import asyncio
import os
import sys
from pathlib import Path

import pytest

TESTS_DIR = Path(__file__).resolve().parent
sys.path[:0] = [str(TESTS_DIR), str(TESTS_DIR.parent)]
TEST_DB = TESTS_DIR.parent / "velogarage_bot_hub_test.db"
os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{TEST_DB.as_posix()}"

from moderation_helpers import FakeApi  # noqa: E402
from sqlalchemy import select  # noqa: E402

from app.bot import keyboards, texts  # noqa: E402
from app.bot.models import BotEvent, BotUser, ensure_bot_tables  # noqa: E402
from app.bot.repository import mark_user_blocked, upsert_bot_user  # noqa: E402
from app.bot.webhook import dispatch_update  # noqa: E402
from app.core.config import settings  # noqa: E402
from app.db.session import AsyncSessionLocal, Base, engine  # noqa: E402

USER_ID = 1000
PRESSURE_URL = "https://pressure.example.app/"
BIKESIZE_URL = "https://bikesize.example.app/"
GEARLAB_URL = "https://gearlab.example.app/"
COMMUNITY_URL = "https://t.me/velogarage_chat"


@pytest.fixture(autouse=True)
def _hub_state(monkeypatch: pytest.MonkeyPatch):
    """Empty hub tables and deterministic hub URLs for every test."""
    monkeypatch.setattr(settings, "PRESSURE_APP_URL", PRESSURE_URL)
    monkeypatch.setattr(settings, "BIKESIZE_APP_URL", BIKESIZE_URL)
    monkeypatch.setattr(settings, "GEARLAB_APP_URL", GEARLAB_URL)
    monkeypatch.setattr(settings, "COMMUNITY_URL", COMMUNITY_URL)
    monkeypatch.setattr(settings, "ADMIN_CHAT_ID", 0)
    monkeypatch.setattr(settings, "ADMIN_TELEGRAM_ID", 0)

    async def _reset() -> None:
        await engine.dispose()
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
            await conn.execute(BotEvent.__table__.delete())
            await conn.execute(BotUser.__table__.delete())

    asyncio.run(_reset())
    yield


def start_update(payload: str = "", user_id: int = USER_ID) -> dict:
    """A private-chat `/start <payload>` update."""
    message = {
        "message_id": 5, "text": f"/start {payload}".strip(),
        "chat": {"id": user_id, "type": "private"},
        "from": {"id": user_id, "first_name": "Rider", "username": "rider"},
    }
    return {"message": message}


def callback_update(data: str, user_id: int = USER_ID) -> dict:
    """A `callback_query` update for one hub button."""
    return {
        "update_id": 1,
        "callback_query": {
            "id": "cb-hub", "from": {"id": user_id, "first_name": "Rider"},
            "message": {"message_id": 6, "chat": {"id": user_id, "type": "private"}},
            "data": data,
        },
    }


def dispatch(update: dict, api: FakeApi) -> str:
    """Route one update through the real webhook dispatcher."""

    async def _run() -> str:
        async with AsyncSessionLocal() as db:
            return await dispatch_update(update, api, db)

    return asyncio.run(_run())


async def _upsert(user_id: int, *, username: str, first_name: str, ref_source: str | None):
    async with AsyncSessionLocal() as db:
        user = await upsert_bot_user(db, user_id, username, first_name, ref_source=ref_source)
        await db.commit()
        return user


def read_user(user_id: int = USER_ID) -> BotUser | None:
    async def _run() -> BotUser | None:
        async with AsyncSessionLocal() as db:
            return await db.get(BotUser, user_id)

    return asyncio.run(_run())


def read_events(event_name: str | None = None) -> list[BotEvent]:
    async def _run() -> list[BotEvent]:
        async with AsyncSessionLocal() as db:
            stmt = select(BotEvent).order_by(BotEvent.id)
            if event_name is not None:
                stmt = stmt.where(BotEvent.event_name == event_name)
            return list((await db.scalars(stmt)).all())

    return asyncio.run(_run())


def test_upsert_preserves_the_initial_attribution() -> None:
    """Criterion 1: the first `ref_source` sticks, profile fields refresh."""
    asyncio.run(_upsert(USER_ID, username="rider", first_name="Rider", ref_source="campaign_a"))
    asyncio.run(_upsert(USER_ID, username="rider_new", first_name="Rider Two", ref_source="campaign_b"))

    user = read_user()
    assert user is not None
    assert user.ref_source == "campaign_a"
    assert (user.username, user.first_name) == ("rider_new", "Rider Two")
    assert user.last_active_at >= user.created_at

    async def _block() -> None:
        async with AsyncSessionLocal() as db:
            assert await mark_user_blocked(db, USER_ID) is True
            await db.commit()

    asyncio.run(_block())
    assert read_user().is_blocked is True

    asyncio.run(_upsert(USER_ID, username="rider_new", first_name="Rider Two", ref_source=None))
    user = read_user()
    assert user is not None and user.is_blocked is False
    assert user.ref_source == "campaign_a"


def test_start_logs_bot_start_and_opens_the_hub() -> None:
    """Criterion 2: `/start promo` upserts, logs `bot_start`, sends four tiles."""
    api = FakeApi()
    assert dispatch(start_update("promo"), api) == "hub_start"

    sent = api.payloads("sendMessage")
    assert len(sent) == 1
    assert sent[0]["text"] == texts.HUB_WELCOME
    rows = sent[0]["reply_markup"]["inline_keyboard"]
    assert [row[0]["text"] for row in rows] == [
        texts.HUB_BUTTON_PRESSURE,
        texts.HUB_BUTTON_BIKESIZE,
        texts.HUB_BUTTON_GEARLAB,
        texts.HUB_BUTTON_COMMUNITY,
        texts.HUB_BUTTON_SUPPORT,
    ]
    assert rows[0][0]["web_app"]["url"] == PRESSURE_URL
    assert rows[1][0]["web_app"]["url"] == BIKESIZE_URL
    assert rows[2][0]["web_app"]["url"] == GEARLAB_URL
    assert rows[3][0]["callback_data"] == keyboards.COMMUNITY_CALLBACK
    assert rows[4][0]["callback_data"] == keyboards.SUPPORT_CALLBACK

    user = read_user()
    assert user is not None and user.ref_source == "promo"
    events = read_events("bot_start")
    assert len(events) == 1
    assert (events[0].user_id, events[0].ref_source) == (USER_ID, "promo")

    # `/help` is the second hub door and logs the same event with a marker.
    help_api = FakeApi()
    help_update = {"message": {**start_update()["message"], "text": "/help"}}
    assert dispatch(help_update, help_api) == "hub_help"
    assert help_api.payloads("sendMessage")[0]["text"] == texts.HUB_HELP
    help_events = read_events("bot_start")
    assert len(help_events) == 2
    assert '"command": "help"' in (help_events[1].meta_json or "")


def test_community_callback_logs_and_sends_the_card() -> None:
    """Criterion 3: `hub:community` logs the click and opens the community chat."""
    api = FakeApi()
    assert dispatch(callback_update(keyboards.COMMUNITY_CALLBACK), api) == "hub_community"

    answered = api.payloads("answerCallbackQuery")
    assert len(answered) == 1 and answered[0]["callback_query_id"] == "cb-hub"
    sent = api.payloads("sendMessage")
    assert len(sent) == 1 and sent[0]["text"] == texts.HUB_COMMUNITY_CARD
    assert sent[0]["reply_markup"]["inline_keyboard"] == [
        [{"text": texts.HUB_COMMUNITY_BUTTON, "url": COMMUNITY_URL}]
    ]
    events = read_events("click_community_group")
    assert len(events) == 1 and events[0].user_id == USER_ID


def test_support_card_offers_stars_invoices() -> None:
    """`hub:support` lists the presets; `hub:donate:50` sends an XTR invoice."""
    api = FakeApi()
    assert dispatch(callback_update(keyboards.SUPPORT_CALLBACK), api) == "hub_support"
    card = api.payloads("sendMessage")[-1]
    tiles = card["reply_markup"]["inline_keyboard"][0]
    assert [tile["callback_data"] for tile in tiles] == [
        f"{keyboards.DONATION_PREFIX}{amount}" for amount in keyboards.DONATION_AMOUNTS
    ]

    api = FakeApi()
    assert dispatch(callback_update(f"{keyboards.DONATION_PREFIX}50"), api) == "hub_donate"
    invoice = api.payloads("sendInvoice")[0]
    assert invoice["currency"] == "XTR" and invoice["provider_token"] == ""
    assert invoice["prices"] == [{"label": "Донат", "amount": 50}]
    donate_events = read_events("click_support_stars")
    assert len(donate_events) == 1 and '"stars": 50' in (donate_events[0].meta_json or "")


def test_gear_command_sends_the_gearlab_tile() -> None:
    """`/gear` and `/gears` upsert the rider, log `open_app_gears`, open GearLab."""
    api = FakeApi()
    update = {"message": {**start_update()["message"], "text": "/gear"}}
    assert dispatch(update, api) == "gear"
    sent = api.payloads("sendMessage")
    assert [card["text"] for card in sent] == [texts.GEAR_CARD]
    assert sent[0]["reply_markup"]["inline_keyboard"] == [
        [{"text": texts.BUTTON_OPEN_GEAR, "web_app": {"url": GEARLAB_URL}}]
    ]
    alias_api = FakeApi()
    alias = {"message": {**start_update()["message"], "text": "/gears"}}
    assert dispatch(alias, alias_api) == "gear"
    assert read_user() is not None
    events = read_events("open_app_gears")
    assert [event.user_id for event in events] == [USER_ID, USER_ID]


def test_ensure_bot_tables_is_idempotent() -> None:
    """A fresh bootstrap creates both tables and a second call adds nothing."""

    async def _run() -> tuple[list[str], list[str]]:
        await engine.dispose()
        async with engine.begin() as conn:
            await conn.run_sync(BotEvent.__table__.drop, checkfirst=True)
            await conn.run_sync(BotUser.__table__.drop, checkfirst=True)
        first = await ensure_bot_tables(engine)
        second = await ensure_bot_tables(engine)
        return first, second

    first, second = asyncio.run(_run())
    assert first == [] and second == []

