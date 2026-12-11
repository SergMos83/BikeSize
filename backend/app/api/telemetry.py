"""First-party funnel telemetry: anonymous ingestion + admin summary.

Privacy contract (152-FZ): the request IP is used **only** as an in-memory rate
limiting key (never written to SQLite, never logged), and the stored row carries
nothing but the whitelisted event name, an optional discipline and a short
`meta` note. No `telegram_id`, no raw `tgWebAppData`, no user agent.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Literal, Optional, get_args

from fastapi import APIRouter, Depends, Header, HTTPException, Request, Response, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.telemetry_rate_limit import allow_event, client_key
from app.core.config import settings
from app.core.security import verify_telegram_init_data
from app.db.session import get_db
from app.models.telemetry import TelemetryEvent

#: Strict funnel whitelist — anything else is rejected with HTTP 422.
EventName = Literal[
    "app_open",
    "calculate_size",
    "compare_frames",
    "slot_click",
    "pro_mode_opened",
    "share_copied",
    "donate_clicked",
]

#: Every whitelisted name, so the summary keeps a stable shape (zeros included).
FUNNEL_EVENT_NAMES: tuple[str, ...] = get_args(EventName)

router = APIRouter(prefix="/api/v1", tags=["telemetry"])


class TelemetryEventIn(BaseModel):
    """One funnel event as sent by `shared/analytics/telemetry.ts`."""

    model_config = ConfigDict(extra="forbid")

    event_name: EventName
    discipline: Optional[str] = Field(default=None, max_length=20)
    meta: Optional[str] = Field(default=None, max_length=120)


def _require_admin(init_data: str) -> int:
    """Project-wide admin guard: verified Telegram user, author only."""
    telegram_id = verify_telegram_init_data(init_data, settings.BOT_TOKEN)
    if telegram_id is None:
        raise HTTPException(status_code=401, detail="Invalid Telegram auth")
    if settings.ADMIN_CHAT_ID != 0 and telegram_id != settings.ADMIN_CHAT_ID:
        raise HTTPException(status_code=403, detail="Admin access required")
    return telegram_id


def _utcnow() -> datetime:
    """Timezone-aware UTC now (matches the model default)."""
    return datetime.now(timezone.utc)


async def _counts(db: AsyncSession, since: Optional[datetime]) -> dict[str, int]:
    """Event counts grouped by name, every whitelisted name present."""
    stmt = select(TelemetryEvent.event_name, func.count(TelemetryEvent.id)).group_by(
        TelemetryEvent.event_name
    )
    if since is not None:
        stmt = stmt.where(TelemetryEvent.created_at >= since)
    totals = {name: 0 for name in FUNNEL_EVENT_NAMES}
    for name, count in (await db.execute(stmt)).all():
        if name in totals:
            totals[name] = int(count)
    return totals


@router.post(
    "/events",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Store one anonymized funnel event",
)
async def create_event(
    payload: TelemetryEventIn,
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> Response:
    """Persist the event and answer `204` — the client never waits for a body."""
    if not allow_event(client_key(request)):
        raise HTTPException(status_code=429, detail="Too many events")
    db.add(
        TelemetryEvent(
            event_name=payload.event_name,
            discipline=payload.discipline,
            meta=payload.meta,
        )
    )
    await db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get(
    "/events/summary",
    summary="Admin funnel summary (24 h / 7 d / all time)",
)
async def read_summary(
    x_telegram_init_data: str = Header(default=""),
    db: AsyncSession = Depends(get_db),
) -> dict[str, dict[str, int]]:
    """Aggregated funnel counters by `event_name` behind the admin guard."""
    _require_admin(x_telegram_init_data)
    now = _utcnow()
    return {
        "last_24h": await _counts(db, now - timedelta(hours=24)),
        "last_7d": await _counts(db, now - timedelta(days=7)),
        "all_time": await _counts(db, None),
    }
