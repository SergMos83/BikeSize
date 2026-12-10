"""Shared fixtures for the T22 commercial slot smoke checks.

Import this module from a script living in ``backend/tests/`` so the throwaway
``DATABASE_URL`` and the deterministic slot defaults are set before any app
module (and therefore ``settings``) is imported.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path
from typing import Optional
from urllib.parse import quote_plus

BACKEND_ROOT = Path(__file__).resolve().parents[1]
#: Throwaway SQLite file so the smoke run never touches `velogarage.db`.
TEST_DB = BACKEND_ROOT / "velogarage_commercial_test.db"

sys.path.insert(0, str(BACKEND_ROOT))

os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{TEST_DB.as_posix()}"
# Deterministic defaults: real `.env` values must not leak into the checks.
os.environ["BOT_TOKEN"] = ""
os.environ["ADMIN_CHAT_ID"] = "0"
os.environ["BOT_USERNAME"] = "BikeSizeBot"
os.environ["COMMERCIAL_SLOT_IS_ACTIVE"] = "true"
os.environ["COMMERCIAL_SLOT_MODE"] = "b2b_pitch"
os.environ["COMMERCIAL_SLOT_BUTTON_TEXT"] = ""
os.environ["COMMERCIAL_SLOT_URL_TEMPLATE"] = ""
os.environ["COMMERCIAL_SLOT_ERID_LABEL"] = ""

from httpx import ASGITransport, AsyncClient  # noqa: E402
from sqlalchemy import func, select  # noqa: E402

from app.db.session import AsyncSessionLocal, Base, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.modules.commercial.models import CommercialClickLog  # noqa: E402

#: `BOT_TOKEN=""` makes the empty header a valid local-dev Telegram auth.
ADMIN_HEADERS = {"x-telegram-init-data": ""}
CPA_URL = "https://www.google.com/search?q={query}"
CPA_BUTTON = "Найти {brand} {model} ({size}) в продаже"
B2B_BUTTON = "Место для вашего веломагазина →"
B2B_URL = "https://t.me/BikeSizeBot?start=b2b"
ERID_LABEL = "Реклама. ООО «Ромашка», erid: 2Vfnxx"
ERID_TOKEN = "2Vfnxx"
#: `Формат 2222 54` quoted once with `quote_plus` (spaces become `+`).
CYRILLIC_QUERY = quote_plus("Формат 2222 54")


def client() -> AsyncClient:
    """In-process HTTP client bound to the FastAPI app."""
    return AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver")


async def reset_schema() -> None:
    """Recreate the throwaway schema from the ORM metadata."""
    await engine.dispose()
    if TEST_DB.exists():
        TEST_DB.unlink()
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)


async def click_count() -> int:
    """Number of rows in ``commercial_click_logs``."""
    async with AsyncSessionLocal() as db:
        return int(await db.scalar(select(func.count(CommercialClickLog.id))) or 0)


async def latest_click() -> Optional[CommercialClickLog]:
    """Most recent CTR row, if any."""
    async with AsyncSessionLocal() as db:
        return await db.scalar(
            select(CommercialClickLog).order_by(CommercialClickLog.timestamp.desc())
        )


async def dispose() -> None:
    """Close the engine and delete the throwaway database file."""
    await engine.dispose()
    if TEST_DB.exists():
        TEST_DB.unlink()
