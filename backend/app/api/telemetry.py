"""First-party funnel telemetry: anonymous ingestion + admin summary.

Privacy contract (152-FZ): the request IP is used **only** as an in-memory rate
limiting key (never written to SQLite, never logged), and the stored row carries
nothing but the whitelisted event name, an optional discipline and a short
`meta` note. No `telegram_id`, no raw `tgWebAppData`, no user agent.

An optional `user_id` / `initData` only feeds the VeloGarage Hub bridge
(`app.api.telemetry_bridge`): it refreshes `bot_users.last_active_at` and maps
`app_open` to `open_app_<app>` (`bikesize` / `pressure` / `gears`) in `bot_events`.
"""

from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Request, Response, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.telemetry_bridge import bridge_event
from app.api.telemetry_rate_limit import allow_event, client_key
from app.core.config import settings
from app.core.security import verify_telegram_init_data
from app.db.session import get_db
from app.models.telemetry import TelemetryEvent
from app.services.telemetry_summary import EventName, build_telemetry_summary

router = APIRouter(prefix="/api/v1", tags=["telemetry"])


class TelemetryEventIn(BaseModel):
    """One funnel event as sent by `shared/analytics/telemetry.ts`."""

    model_config = ConfigDict(extra="forbid")

    event_name: EventName
    discipline: Optional[str] = Field(default=None, max_length=20)
    meta: Optional[str] = Field(default=None, max_length=120)
    #: Which mini app sent the event; `None` means the frame-size calculator.
    app_name: Optional[str] = Field(default=None, max_length=24)
    #: Optional Telegram id — never stored in `telemetry_events`.
    user_id: Optional[int] = Field(default=None, gt=0)


def _require_admin(init_data: str) -> int:
    """Project-wide admin guard: verified Telegram user, author only."""
    telegram_id = verify_telegram_init_data(init_data, settings.BOT_TOKEN)
    if telegram_id is None:
        raise HTTPException(status_code=401, detail="Invalid Telegram auth")
    if settings.ADMIN_CHAT_ID != 0 and telegram_id != settings.ADMIN_CHAT_ID:
        raise HTTPException(status_code=403, detail="Admin access required")
    return telegram_id


@router.post(
    "/events",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Store one anonymized funnel event",
)
async def create_event(
    payload: TelemetryEventIn,
    request: Request,
    x_telegram_init_data: str = Header(default=""),
    db: AsyncSession = Depends(get_db),
) -> Response:
    """Persist the event, bridge the optional rider id, answer `204`."""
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
    try:
        await bridge_event(
            db,
            event_name=payload.event_name,
            app_name=payload.app_name,
            user_id=payload.user_id,
            init_data=x_telegram_init_data,
        )
    except SQLAlchemyError:
        # Analytics must never fail the rider's request: the anonymous row stays.
        await db.rollback()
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
    # Same aggregation the admin `/stats` bot command renders, so the two never drift.
    return await build_telemetry_summary(db)
