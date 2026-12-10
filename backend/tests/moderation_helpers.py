"""Shared fixtures for the T20 admin pre-moderation smoke checks.

Import this module from a script living in `backend/tests/` so the script
directory (and therefore this module) stays importable without a package.
"""

from __future__ import annotations

import os
from pathlib import Path
from typing import Any

BACKEND_ROOT = Path(__file__).resolve().parents[1]
#: Throwaway SQLite file so the smoke runs never touch `velogarage.db`.
TEST_DB = BACKEND_ROOT / "velogarage_moderation_test.db"

ADMIN_ID = 424242
#: Bot API rejects callback data longer than 64 bytes.
CALLBACK_DATA_LIMIT = 64


def use_test_database() -> None:
    """Point `DATABASE_URL` at the throwaway file before importing the app."""
    os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{TEST_DB.as_posix()}"


class FakeApi:
    """Records Bot API calls so handlers can be checked without network."""

    def __init__(self) -> None:
        self.calls: list[tuple[str, dict[str, Any]]] = []

    async def __call__(self, method: str, payload: dict[str, Any]) -> Any:
        self.calls.append((method, dict(payload)))
        return {"ok": True}

    def payloads(self, method: str) -> list[dict[str, Any]]:
        return [payload for name, payload in self.calls if name == method]


def pending_frame(**overrides: Any) -> dict[str, Any]:
    """A pending crowdsourced frame ready for moderation."""
    payload: dict[str, Any] = {
        "brand": "T20",
        "model": "Pending",
        "discipline": "mtb",
        "size_label": "M",
        "stack_mm": 600,
        "reach_mm": 435,
        "ett_mm": 610,
        "claimed_min_height_cm": 170,
        "claimed_max_height_cm": 180,
        "moderation_status": "pending",
        "is_dream_benchmark": False,
        "is_current_market": True,
        "author_telegram_id": 777,
    }
    payload.update(overrides)
    return payload


def callback_update(
    frame_id: str,
    action: str,
    *,
    sender_id: int = ADMIN_ID,
    chat_id: int = ADMIN_ID,
) -> dict[str, Any]:
    """An `Update.callback_query` as Telegram would deliver it."""
    return {
        "id": "cb-1",
        "from": {"id": sender_id, "first_name": "Author"},
        "message": {
            "message_id": 55,
            "chat": {"id": chat_id},
            "text": "pending frame",
        },
        "data": f"mod:{action}:{frame_id}",
    }


async def reset_schema() -> None:
    """Recreate the throwaway schema from the ORM metadata."""
    from app.db.session import Base, engine

    await engine.dispose()
    if TEST_DB.exists():
        TEST_DB.unlink()
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)


async def dispose() -> None:
    """Close the engine and delete the throwaway database file."""
    from app.db.session import engine

    await engine.dispose()
    if TEST_DB.exists():
        TEST_DB.unlink()
