"""pytest suite for the first-party funnel telemetry API.

Run from the repo root:
    backend\\.venv\\Scripts\\python.exe -m pytest backend\\tests\\test_telemetry.py -q

Covers `POST /api/v1/events` (write + validation + rate limit) and the admin
`GET /api/v1/events/summary` (guard + 24 h / 7 d / all-time aggregation).
"""

from __future__ import annotations

import asyncio
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest

BACKEND_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_ROOT))

#: Throwaway SQLite file so the suite never touches `velogarage.db`.
TEST_DB = BACKEND_ROOT / "velogarage_telemetry_test.db"
os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{TEST_DB.as_posix()}"
os.environ["BOT_TOKEN"] = ""
os.environ["ADMIN_CHAT_ID"] = "0"

from httpx import ASGITransport, AsyncClient  # noqa: E402
from sqlalchemy import inspect, select  # noqa: E402

from app.api.telemetry_rate_limit import (  # noqa: E402
    RATE_LIMIT_EVENTS,
    reset_rate_limiter,
)
from app.core.config import settings  # noqa: E402
from app.db.session import AsyncSessionLocal, Base, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models.telemetry import TelemetryEvent  # noqa: E402

EVENTS_URL = "/api/v1/events"
SUMMARY_URL = "/api/v1/events/summary"
#: `BOT_TOKEN=""` + `ADMIN_CHAT_ID=0` make the empty header a valid local auth.
ADMIN_HEADERS = {"x-telegram-init-data": ""}


def _client() -> AsyncClient:
    """In-process HTTP client bound to the FastAPI app."""
    return AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver")


async def _recreate_schema() -> None:
    """Rebuild the throwaway schema from the ORM metadata."""
    await engine.dispose()
    if TEST_DB.exists():
        TEST_DB.unlink()
    async with engine.begin() as conn:
        # drop_all keeps the suite clean even when another test module configured
        # DATABASE_URL first (the engine is built at import time).
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)


def post_event(payload: dict) -> int:
    """POST one event and return the status code."""

    async def _run() -> int:
        async with _client() as http:
            return (await http.post(EVENTS_URL, json=payload)).status_code

    return asyncio.run(_run())


def get_summary(headers: dict) -> tuple[int, dict]:
    """GET the admin summary and return `(status_code, json)`."""

    async def _run() -> tuple[int, dict]:
        async with _client() as http:
            response = await http.get(SUMMARY_URL, headers=headers)
            body = response.json() if response.status_code == 200 else {}
            return response.status_code, body

    return asyncio.run(_run())


def insert_event(name: str, age: timedelta = timedelta(), discipline=None) -> None:
    """Write a row with an explicit timestamp (bypasses the HTTP layer)."""

    async def _run() -> None:
        async with AsyncSessionLocal() as db:
            db.add(
                TelemetryEvent(
                    event_name=name,
                    discipline=discipline,
                    meta="size=M",
                    created_at=datetime.now(timezone.utc) - age,
                )
            )
            await db.commit()

    asyncio.run(_run())


def stored_events() -> list[TelemetryEvent]:
    """Every stored row in insertion order."""

    async def _run() -> list[TelemetryEvent]:
        stmt = select(TelemetryEvent).order_by(TelemetryEvent.id)
        async with AsyncSessionLocal() as db:
            return list((await db.scalars(stmt)).all())

    return asyncio.run(_run())


@pytest.fixture(autouse=True)
def _fresh_state():
    """Every test starts with an empty table and an empty rate limiter."""
    reset_rate_limiter()
    asyncio.run(_recreate_schema())
    yield
    reset_rate_limiter()



def test_post_event_returns_204_and_persists() -> None:
    """A whitelisted event is stored verbatim and answered with `204`."""
    payload = {"event_name": "calculate_size", "discipline": "gravel", "meta": "size=M"}
    assert post_event(payload) == 204
    rows = stored_events()
    assert len(rows) == 1
    assert rows[0].event_name == "calculate_size"
    assert rows[0].discipline == "gravel"
    assert rows[0].meta == "size=M"
    assert rows[0].created_at is not None


def test_storage_has_no_personal_columns() -> None:
    """152-FZ: the table cannot hold an IP, a Telegram id or raw init data."""

    async def _columns() -> list[str]:
        async with engine.begin() as conn:
            return await conn.run_sync(
                lambda sync_conn: [
                    column["name"]
                    for column in inspect(sync_conn).get_columns("telemetry_events")
                ]
            )

    assert sorted(asyncio.run(_columns())) == [
        "created_at",
        "discipline",
        "event_name",
        "id",
        "meta",
    ]


def test_validation_rejects_unknown_names_and_oversized_fields() -> None:
    """The whitelist and the length caps reject anything else with `422`."""
    assert post_event({"event_name": "hack_the_planet"}) == 422
    assert post_event({"event_name": "app_open", "discipline": "x" * 21}) == 422
    assert post_event({"event_name": "app_open", "meta": "y" * 121}) == 422
    assert post_event({"event_name": "app_open", "telegram_id": 777}) == 422
    assert post_event({"event_name": "app_open", "discipline": "x" * 20}) == 204


def test_rate_limit_returns_429() -> None:
    """The 31st event inside the 60 s window is rejected without a DB write."""
    for _ in range(RATE_LIMIT_EVENTS):
        assert post_event({"event_name": "app_open"}) == 204
    assert post_event({"event_name": "app_open"}) == 429
    assert len(stored_events()) == RATE_LIMIT_EVENTS


def test_summary_requires_valid_telegram_auth(monkeypatch: pytest.MonkeyPatch) -> None:
    """A configured bot token makes a bogus / empty header a `401`."""
    monkeypatch.setattr(settings, "BOT_TOKEN", "123456:secret")
    status_code, _ = get_summary(ADMIN_HEADERS)
    assert status_code == 401


def test_summary_rejects_non_admin(monkeypatch: pytest.MonkeyPatch) -> None:
    """A verified but non-admin user hits the `403` branch."""
    monkeypatch.setattr(settings, "ADMIN_CHAT_ID", 424242)
    status_code, _ = get_summary(ADMIN_HEADERS)
    assert status_code == 403


def test_summary_aggregates_windows() -> None:
    """`last_24h` / `last_7d` / `all_time` count events per window."""
    insert_event("app_open")
    insert_event("app_open", age=timedelta(days=2))
    insert_event("slot_click", age=timedelta(days=2), discipline="road")
    insert_event("share_copied", age=timedelta(days=10))

    status_code, body = get_summary(ADMIN_HEADERS)
    assert status_code == 200
    assert set(body) == {"last_24h", "last_7d", "all_time"}
    assert body["last_24h"]["app_open"] == 1
    assert body["last_24h"]["slot_click"] == 0
    assert body["last_7d"]["app_open"] == 2
    assert body["last_7d"]["slot_click"] == 1
    assert body["last_7d"]["share_copied"] == 0
    assert body["all_time"]["share_copied"] == 1
    assert body["all_time"]["app_open"] == 2
