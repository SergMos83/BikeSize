"""Mini App → VeloGarage Hub bridge: rider attribution + `open_app_*` events.

`telemetry_events` stays fully anonymous. A Telegram id — sent explicitly by the
mini app or verified from `initData` — is used only to refresh the rider's
`bot_users.last_active_at` and, for `app_open`, to append the mapped
`open_app_<app>` (`bikesize` / `pressure` / `gears`) row to `bot_events`. Without
an id nothing personal is written anywhere.
"""

from __future__ import annotations

from sqlalchemy.ext.asyncio import AsyncSession

from app.bot.repository import log_bot_event, upsert_bot_user
from app.core.config import settings
from app.core.security import verify_telegram_init_data

DEFAULT_APP_NAME = "bikesize"
APP_OPEN_EVENT = "app_open"
APP_EVENT_PREFIX = "open_app_"
APP_NAME_LIMIT = 24


def normalize_app_name(value: str | None) -> str:
    """`"Pressure"` / `"bikesize"` / `None` → a safe event-name slug."""
    slug = "".join(
        char if char.isalnum() else "_" for char in (value or "").strip().lower()
    ).strip("_")
    return (slug or DEFAULT_APP_NAME)[:APP_NAME_LIMIT]


def app_open_event_name(event_name: str, app_name: str | None) -> str | None:
    """`app_open` + app → `open_app_<app>`; every other event is not mapped."""
    if event_name != APP_OPEN_EVENT:
        return None
    return f"{APP_EVENT_PREFIX}{normalize_app_name(app_name)}"


def init_data_user_id(init_data: str) -> int | None:
    """Telegram id of a non-empty, signature-verified `initData` payload."""
    if not init_data.strip():
        return None
    return verify_telegram_init_data(init_data, settings.BOT_TOKEN)


async def bridge_event(
    session: AsyncSession,
    *,
    event_name: str,
    app_name: str | None,
    user_id: int | None = None,
    init_data: str = "",
) -> str | None:
    """Upsert the rider and log the mapped app-open event; `None` without an id."""
    telegram_id = user_id if user_id and user_id > 0 else init_data_user_id(init_data)
    if telegram_id is None:
        return None
    # Profile fields are unknown here: `upsert_bot_user` keeps the stored ones.
    await upsert_bot_user(session, telegram_id, None, None)
    mapped = app_open_event_name(event_name, app_name)
    if mapped is not None:
        await log_bot_event(
            session, telegram_id, mapped, meta={"app": normalize_app_name(app_name)}
        )
    await session.commit()
    return mapped
