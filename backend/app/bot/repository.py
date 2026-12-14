"""Hub persistence: user attribution and the append-only event log.

Every function flushes but never commits: the handler owns the transaction, so
one `/start` writes the rider row and its `bot_start` event atomically.
"""

from __future__ import annotations

import json
from collections.abc import Mapping
from datetime import datetime, timedelta, timezone
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.bot.bot_stats import get_bot_breakdown
from app.bot.config import DEFAULT_BOT_NAME, normalize_bot_name
from app.bot.models import BotEvent, BotUser
from app.models.telemetry import TelemetryEvent

USERNAME_LIMIT = 64
FIRST_NAME_LIMIT = 128
REF_SOURCE_LIMIT = 64
EVENT_NAME_LIMIT = 50

#: Hub events rendered by the `/admin` dashboard (zero-filled per window).
ADMIN_EVENT_NAMES: tuple[str, ...] = (
    "bot_start",
    "open_app_pressure",
    "open_app_bikesize",
    "open_app_gears",
    "click_community_group",
    "donation_success",
)
DIRECT_SOURCE = "(direct)"
TOP_REF_SOURCES = 5


def _utcnow() -> datetime:
    """Timezone-aware UTC timestamp shared by both tables."""
    return datetime.now(timezone.utc)


def _clean(value: Any, limit: int) -> str | None:
    """Trimmed, length-capped string or `None` for an empty / non-string value."""
    if not isinstance(value, str):
        return None
    cleaned = value.strip()
    return cleaned[:limit] if cleaned else None


def _dump_meta(meta: Mapping[str, Any] | None) -> str | None:
    """Compact JSON for the `meta_json` column (`None` when there is nothing)."""
    if not meta:
        return None
    return json.dumps(dict(meta), ensure_ascii=False, sort_keys=True)


def _merge_bot_names(seen: str | None, bot_name: str) -> str:
    """Append `bot_name` to the comma-separated `bots_seen` list exactly once."""
    names = [name for name in (seen or "").split(",") if name]
    if bot_name not in names:
        names.append(bot_name)
    return ",".join(names)


async def upsert_bot_user(
    session: AsyncSession,
    user_id: int,
    username: str | None,
    first_name: str | None,
    ref_source: str | None = None,
    bot_name: str = DEFAULT_BOT_NAME,
) -> BotUser:
    """Insert the rider or refresh the returning one (attribution preserved).

    The very first ``ref_source`` sticks: a later deep link never overwrites the
    campaign that actually brought the rider in. ``is_blocked`` is cleared on
    every visit because Telegram delivered a fresh `/start`. ``bot_name`` is the
    bot that received the update: it becomes ``last_bot_name`` and is appended
    once to the comma-separated ``bots_seen`` list.
    """
    now = _utcnow()
    bot = normalize_bot_name(bot_name)
    user = await session.get(BotUser, user_id)
    if user is None:
        user = BotUser(
            user_id=user_id,
            username=_clean(username, USERNAME_LIMIT),
            first_name=_clean(first_name, FIRST_NAME_LIMIT),
            ref_source=_clean(ref_source, REF_SOURCE_LIMIT),
            created_at=now,
            last_active_at=now,
            is_blocked=False,
            last_bot_name=bot,
            bots_seen=bot,
        )
        session.add(user)
    else:
        user.last_active_at = now
        # A non-profile signal (the telemetry bridge knows only the id) must not
        # erase the name captured by the last `/start`.
        if username is not None:
            user.username = _clean(username, USERNAME_LIMIT)
        if first_name is not None:
            user.first_name = _clean(first_name, FIRST_NAME_LIMIT)
        if user.ref_source is None:
            user.ref_source = _clean(ref_source, REF_SOURCE_LIMIT)
        user.is_blocked = False
        user.last_bot_name = bot
        user.bots_seen = _merge_bot_names(user.bots_seen, bot)
    await session.flush()
    return user


async def log_bot_event(
    session: AsyncSession,
    user_id: int | None,
    event_name: str,
    ref_source: str | None = None,
    meta: Mapping[str, Any] | None = None,
    bot_name: str = DEFAULT_BOT_NAME,
) -> BotEvent:
    """Append one hub funnel event (`bot_start`, `click_community_group`, …)."""
    event = BotEvent(
        user_id=user_id,
        event_name=(_clean(event_name, EVENT_NAME_LIMIT) or "unknown"),
        bot_name=normalize_bot_name(bot_name),
        ref_source=_clean(ref_source, REF_SOURCE_LIMIT),
        meta_json=_dump_meta(meta),
        created_at=_utcnow(),
    )
    session.add(event)
    await session.flush()
    return event


async def mark_user_blocked(session: AsyncSession, user_id: int) -> bool:
    """Flag a rider as blocked; `False` when the bot never saw that id."""
    user = await session.get(BotUser, user_id)
    if user is None:
        return False
    user.is_blocked = True
    await session.flush()
    return True


async def _count_users(session: AsyncSession, *conditions: Any) -> int:
    """`COUNT(*)` over `bot_users` with optional filters."""
    stmt = select(func.count()).select_from(BotUser)
    if conditions:
        stmt = stmt.where(*conditions)
    return int(await session.scalar(stmt) or 0)


async def _event_breakdown(
    session: AsyncSession, since: datetime
) -> dict[str, int]:
    """Counts of `ADMIN_EVENT_NAMES` since `since`; every key is present."""
    stmt = (
        select(BotEvent.event_name, func.count(BotEvent.id))
        .where(BotEvent.created_at >= since)
        .group_by(BotEvent.event_name)
    )
    totals = {name: 0 for name in ADMIN_EVENT_NAMES}
    for name, count in (await session.execute(stmt)).all():
        if name in totals:
            totals[name] = int(count)
    return totals


async def _mini_app_events(session: AsyncSession, since: datetime) -> int:
    """Mini App funnel rows (`telemetry_events`) since `since`."""
    return int(
        await session.scalar(
            select(func.count(TelemetryEvent.id)).where(
                TelemetryEvent.created_at >= since
            )
        )
        or 0
    )


async def get_admin_stats(session: AsyncSession) -> dict[str, Any]:
    """One dashboard payload: riders, attribution, 7 d / 30 d event windows.

    Combines all three tables: `bot_users` (audience + retention), `bot_events`
    (hub funnel) and the anonymous Mini App `telemetry_events` (app activity).
    """
    now = _utcnow()
    since_7d = now - timedelta(days=7)
    since_30d = now - timedelta(days=30)
    source = func.coalesce(BotUser.ref_source, DIRECT_SOURCE)
    ref_rows = (
        await session.execute(
            select(source.label("source"), func.count(BotUser.user_id).label("users"))
            .group_by(source)
            .order_by(func.count(BotUser.user_id).desc(), source)
            .limit(TOP_REF_SOURCES)
        )
    ).all()
    return {
        "users": {
            "total": await _count_users(session),
            "active_24h": await _count_users(
                session, BotUser.last_active_at >= now - timedelta(hours=24)
            ),
            "active_7d": await _count_users(
                session, BotUser.last_active_at >= since_7d
            ),
            "active_30d": await _count_users(
                session, BotUser.last_active_at >= since_30d
            ),
            "blocked": await _count_users(session, BotUser.is_blocked.is_(True)),
        },
        "ref_sources": [
            {"source": str(row.source), "users": int(row.users)} for row in ref_rows
        ],
        "events": {
            "last_7d": await _event_breakdown(session, since_7d),
            "last_30d": await _event_breakdown(session, since_30d),
        },
        "bots": await get_bot_breakdown(session, since_7d, since_30d),
        "mini_app": {
            "last_7d": await _mini_app_events(session, since_7d),
            "last_30d": await _mini_app_events(session, since_30d),
        },
    }

