"""Per-bot breakdown of the `/admin` dashboard (`get_admin_stats`).

Every key is zero-filled for the two known bots (`tpc`, `bikeapp`); a row written
by an unexpected bot keeps its own key, so a third bot is never hidden.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.bot.config import BOT_NAMES, normalize_bot_name
from app.bot.models import BotEvent, BotUser


def _empty() -> dict[str, int]:
    """Both configured bots at zero."""
    return {name: 0 for name in BOT_NAMES}


def _merge(rows: Any) -> dict[str, int]:
    """`(bot_name, count)` rows -> a zero-filled `bot_name -> count` map."""
    totals = _empty()
    for raw_name, count in rows:
        name = normalize_bot_name(raw_name if isinstance(raw_name, str) else None)
        totals[name] = totals.get(name, 0) + int(count or 0)
    return totals


async def bot_user_breakdown(session: AsyncSession) -> dict[str, int]:
    """Riders grouped by the bot that delivered their latest update."""
    stmt = (
        select(BotUser.last_bot_name, func.count(BotUser.user_id))
        .group_by(BotUser.last_bot_name)
    )
    return _merge((await session.execute(stmt)).all())


async def bot_event_breakdown(
    session: AsyncSession, since: datetime
) -> dict[str, int]:
    """Hub events since `since`, grouped by the bot that received the update."""
    stmt = (
        select(BotEvent.bot_name, func.count(BotEvent.id))
        .where(BotEvent.created_at >= since)
        .group_by(BotEvent.bot_name)
    )
    return _merge((await session.execute(stmt)).all())


async def get_bot_breakdown(
    session: AsyncSession, since_7d: datetime, since_30d: datetime
) -> dict[str, dict[str, int]]:
    """The compact `users` / `last_7d` / `last_30d` per-bot dashboard block."""
    return {
        "users": await bot_user_breakdown(session),
        "last_7d": await bot_event_breakdown(session, since_7d),
        "last_30d": await bot_event_breakdown(session, since_30d),
    }
