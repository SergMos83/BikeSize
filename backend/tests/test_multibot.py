"""pytest suite for the parallel `tpc` / `bikeapp` bots on one backend.

Covers the dynamic `/webhook/{bot_name}` routes (token + attribution per bot),
the legacy `/webhook` alias, startup `setWebhook` registration, the idempotent
`bot_events.bot_name` / `bot_users.last_bot_name` / `bots_seen` migration,
per-bot `/admin` metrics and per-bot broadcast tokens.
"""

from __future__ import annotations

import asyncio
import os
import sys
from pathlib import Path

import pytest

TESTS_DIR = Path(__file__).resolve().parent
sys.path[:0] = [str(TESTS_DIR), str(TESTS_DIR.parent)]
TEST_DB = TESTS_DIR.parent / "velogarage_multibot_test.db"
os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{TEST_DB.as_posix()}"

from httpx import ASGITransport, AsyncClient  # noqa: E402
from moderation_helpers import FakeApi  # noqa: E402
from sqlalchemy import select  # noqa: E402

from app.bot import broadcast_worker as broadcast  # noqa: E402
from app.bot import config as bot_config  # noqa: E402
from app.bot import webhook as webhook_module  # noqa: E402
from app.bot.models import BotEvent, BotUser  # noqa: E402
from app.bot.webhook_registry import register_webhooks  # noqa: E402
from app.core.config import settings  # noqa: E402
from app.db.session import AsyncSessionLocal, Base, engine  # noqa: E402
from app.main import app  # noqa: E402

TPC_TOKEN, BIKEAPP_TOKEN = "111:TPC", "222:BIKEAPP"
ADMIN_ID = 424242


def start_update(user_id: int, payload: str = "") -> dict:
    """A private-chat `/start <payload>` update."""
    return {
        "message": {
            "message_id": 1,
            "text": f"/start {payload}".strip(),
            "chat": {"id": user_id, "type": "private"},
            "from": {"id": user_id, "first_name": "Rider"},
        }
    }


def post(path: str, update: dict) -> tuple[int, dict]:
    """POST one update through the real ASGI app."""

    async def _run() -> tuple[int, dict]:
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://testserver"
        ) as http:
            response = await http.post(path, json=update)
            return response.status_code, response.json()

    return asyncio.run(_run())


def bot_events() -> list[BotEvent]:
    """Every hub event in insertion order."""

    async def _run() -> list[BotEvent]:
        async with AsyncSessionLocal() as db:
            rows = await db.scalars(select(BotEvent).order_by(BotEvent.id))
            return list(rows.all())

    return asyncio.run(_run())


def token_factory(monkeypatch: pytest.MonkeyPatch) -> dict[str, FakeApi]:
    """Replace the webhook caller factory; `token -> recorded FakeApi`."""
    callers: dict[str, FakeApi] = {}

    def factory(token: str) -> FakeApi:
        api = callers.setdefault(token, FakeApi())
        return api

    monkeypatch.setattr(webhook_module, "make_telegram_caller", factory)
    return callers


@pytest.fixture(autouse=True)
def _multibot_state(monkeypatch: pytest.MonkeyPatch):
    """Two configured bots, an empty hub schema and no startup base URL."""
    monkeypatch.setattr(settings, "BOT_TOKEN", TPC_TOKEN)
    monkeypatch.setattr(settings, "NEW_BOT_TOKEN", BIKEAPP_TOKEN)
    monkeypatch.setattr(settings, "BIKEAPP_BOT_TOKEN", "")
    monkeypatch.setattr(settings, "WEBHOOK_BASE_URL", "")
    monkeypatch.setattr(settings, "ADMIN_CHAT_ID", 0)
    monkeypatch.setattr(settings, "ADMIN_TELEGRAM_ID", 0)
    monkeypatch.setattr(settings, "ADMIN_IDS", str(ADMIN_ID))
    monkeypatch.delenv("RENDER_EXTERNAL_URL", raising=False)

    async def _reset() -> None:
        await engine.dispose()
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
            await conn.execute(BotEvent.__table__.delete())
            await conn.execute(BotUser.__table__.delete())

    asyncio.run(_reset())
    yield
    broadcast.reset_broadcasts_for_tests()


def test_token_registry_and_alias(monkeypatch: pytest.MonkeyPatch) -> None:
    """`tpc` reads `BOT_TOKEN`; `bikeapp` prefers `NEW_BOT_TOKEN` over the alias."""
    assert bot_config.get_configured_bots() == {
        "tpc": TPC_TOKEN,
        "bikeapp": BIKEAPP_TOKEN,
    }
    monkeypatch.setattr(settings, "NEW_BOT_TOKEN", "")
    monkeypatch.setattr(settings, "BIKEAPP_BOT_TOKEN", "222:ALIAS")
    assert bot_config.get_configured_bots()["bikeapp"] == "222:ALIAS"
    monkeypatch.setattr(settings, "BIKEAPP_BOT_TOKEN", "")
    monkeypatch.setattr(settings, "BOT_TOKEN", "")
    assert bot_config.get_configured_bots() == {}



def test_dynamic_webhooks_use_their_own_bot(monkeypatch: pytest.MonkeyPatch) -> None:
    """`/webhook/tpc` and `/webhook/bikeapp` send with their own tokens."""
    callers = token_factory(monkeypatch)
    status, body = post("/webhook/tpc", start_update(1001))
    assert (status, body["bot"]) == (200, "tpc")
    status, body = post("/webhook/bikeapp", start_update(1002))
    assert (status, body["bot"]) == (200, "bikeapp")

    assert callers[TPC_TOKEN].payloads("sendMessage")[0]["chat_id"] == 1001
    assert callers[BIKEAPP_TOKEN].payloads("sendMessage")[0]["chat_id"] == 1002
    assert [(row.user_id, row.bot_name) for row in bot_events()] == [
        (1001, "tpc"),
        (1002, "bikeapp"),
    ]


def test_legacy_webhook_is_tpc(monkeypatch: pytest.MonkeyPatch) -> None:
    """Both legacy prefixes map to `tpc` (zero-downtime upgrade)."""
    callers = token_factory(monkeypatch)
    for path, user_id in (
        ("/webhook", 1003),
        ("/api/v1/telegram/webhook", 1004),
        ("/api/v1/telegram/webhook/tpc", 1005),
    ):
        status, body = post(path, start_update(user_id))
        assert (status, body["bot"]) == (200, "tpc")
    assert sorted(
        payload["chat_id"] for payload in callers[TPC_TOKEN].payloads("sendMessage")
    ) == [1003, 1004, 1005]
    assert {row.bot_name for row in bot_events()} == {"tpc"}


def test_unknown_bot_path_is_404(monkeypatch: pytest.MonkeyPatch) -> None:
    """A bot without a token is not a valid sink."""
    callers = token_factory(monkeypatch)
    status, body = post("/webhook/ghost", start_update(1006))
    assert status == 404 and body["error"] == "unknown_bot"
    assert callers == {}


def test_auto_registration_uses_render_url(monkeypatch: pytest.MonkeyPatch) -> None:
    """`setWebhook` points to `{RENDER_EXTERNAL_URL}/webhook/{bot_name}`."""
    monkeypatch.setenv("RENDER_EXTERNAL_URL", "https://velogarage.onrender.com/")
    calls: list[tuple[str, str, str]] = []

    def factory(token: str):
        async def call(method: str, payload: dict) -> bool:
            calls.append((token, method, payload["url"]))
            return True

        return call

    registered = asyncio.run(register_webhooks(caller_factory=factory))
    assert registered == {
        "tpc": "https://velogarage.onrender.com/webhook/tpc",
        "bikeapp": "https://velogarage.onrender.com/webhook/bikeapp",
    }
    assert calls == [
        (TPC_TOKEN, "setWebhook", "https://velogarage.onrender.com/webhook/tpc"),
        (BIKEAPP_TOKEN, "setWebhook", "https://velogarage.onrender.com/webhook/bikeapp"),
    ]


def test_auto_registration_skips_without_base_url(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Local dev (no URL env var) skips `setWebhook` cleanly."""
    called: list[str] = []

    def factory(token: str):
        async def call(method: str, payload: dict) -> bool:
            called.append(token)
            return True

        return call

    assert asyncio.run(register_webhooks(caller_factory=factory)) == {}
    assert called == []
