"""Admin-only `/stats`: live funnel telemetry straight from `telemetry_events`.

Only `ADMIN_TELEGRAM_ID` (which inherits `ADMIN_CHAT_ID` when unset) ever sees
the numbers. Every other sender is silently ignored: no reply, no echo of the
command, nothing logged (the funnel table itself stays anonymous — see
`app.models.telemetry`).
"""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.bot.parsing import as_mapping, read_chat_id, read_int
from app.bot.telegram_api import TelegramApiCaller, safe_telegram_call
from app.services.telemetry_summary import (
    build_telemetry_summary,
    format_stats_message,
)

STATS_COMMAND = "stats"


def is_admin_stats_request(user_id: int | None, admin_telegram_id: int) -> bool:
    """`True` only for the configured author; an unset id (`0`) never matches."""
    if admin_telegram_id <= 0 or user_id is None:
        return False
    return user_id == admin_telegram_id


def read_sender_id(message: Mapping[str, Any]) -> int | None:
    """Telegram id of the message author (`None` for channel posts)."""
    sender = as_mapping(message.get("from"))
    return read_int(sender.get("id")) if sender is not None else None


async def send_stats_report(
    chat_id: int, call_api: TelegramApiCaller, db: AsyncSession
) -> str:
    """Render the shared funnel summary into the admin chat."""
    summary = await build_telemetry_summary(db)
    sent = await safe_telegram_call(
        call_api,
        "sendMessage",
        {"chat_id": chat_id, "text": format_stats_message(summary)},
    )
    return "stats" if sent else "stats_failed"


async def handle_stats_command(
    message: Mapping[str, Any],
    admin_telegram_id: int,
    call_api: TelegramApiCaller,
    db: AsyncSession,
) -> str:
    """Guard the sender, then answer the admin with the funnel counters."""
    if not is_admin_stats_request(read_sender_id(message), admin_telegram_id):
        return "stats_forbidden"
    chat_id = read_chat_id(message)
    if chat_id is None:
        return "ignored"
    return await send_stats_report(chat_id, call_api, db)
