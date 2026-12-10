"""Commercial slot API: active config, click analytics and the safe `/go` redirect.

The redirect target is always rendered from the server-stored ``url_template``;
no request may pass its own destination, so `/go` cannot be abused as an open
redirect. Raw click reports live under `/analytics/slot-click`.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, Header, HTTPException, Query, status
from fastapi.responses import RedirectResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import verify_telegram_init_data
from app.db.session import get_db
from app.modules.commercial.schemas import (
    CommercialSlotDTO,
    CommercialSlotUpdate,
    SlotClickRequest,
    SlotClickResponse,
)
from app.modules.commercial.services.slot_store import (
    apply_slot_update,
    ensure_slot_config,
    record_click,
    track_slot_click,
)

router = APIRouter(tags=["commercial"])

SLOT_UNAVAILABLE = "Commercial slot is not available"


def _require_admin(init_data: str) -> int:
    """Same guard as the JSON import: verified Telegram user, author-only."""
    telegram_id = verify_telegram_init_data(init_data, settings.BOT_TOKEN)
    if telegram_id is None:
        raise HTTPException(status_code=401, detail="Invalid Telegram auth")
    if settings.ADMIN_CHAT_ID != 0 and telegram_id != settings.ADMIN_CHAT_ID:
        raise HTTPException(status_code=403, detail="Admin access required")
    return telegram_id


@router.get(
    "/api/v1/config/commercial-slot",
    response_model=CommercialSlotDTO,
    summary="Active commercial slot configuration",
)
async def read_commercial_slot(
    db: AsyncSession = Depends(get_db),
) -> CommercialSlotDTO:
    """Return the stored slot config (seeded from `.env` on first call)."""
    config = await ensure_slot_config(db)
    return CommercialSlotDTO.model_validate(config, from_attributes=True)


@router.put(
    "/api/v1/config/commercial-slot",
    response_model=CommercialSlotDTO,
    summary="Admin update of the commercial slot (no frontend rebuild)",
)
async def update_commercial_slot(
    req: CommercialSlotUpdate,
    x_telegram_init_data: str = Header(default=""),
    db: AsyncSession = Depends(get_db),
) -> CommercialSlotDTO:
    """Patch mode / templates / erid label; templates are validated first."""
    _require_admin(x_telegram_init_data)
    try:
        config = await apply_slot_update(db, req)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return CommercialSlotDTO.model_validate(config, from_attributes=True)


@router.post(
    "/api/v1/analytics/slot-click",
    response_model=SlotClickResponse,
    summary="Log a commercial slot click",
)
async def log_slot_click(
    req: SlotClickRequest,
    db: AsyncSession = Depends(get_db),
) -> SlotClickResponse:
    """Store one CTR row and acknowledge it."""
    await record_click(
        db,
        mode=req.mode,
        brand=req.brand,
        model=req.model,
        size=req.size,
        discipline=req.discipline,
    )
    return SlotClickResponse()


@router.get(
    "/api/v1/go",
    response_class=RedirectResponse,
    status_code=status.HTTP_302_FOUND,
    summary="Track and redirect through the commercial slot",
    responses={
        302: {"description": "Redirect to the server-configured advertiser URL"},
        503: {"description": SLOT_UNAVAILABLE},
    },
)
async def commercial_redirect(
    brand: str = Query(default="", max_length=64),
    model: str = Query(default="", max_length=128),
    size: str = Query(default="", max_length=16),
    discipline: str = Query(default="", max_length=16),
    db: AsyncSession = Depends(get_db),
) -> RedirectResponse:
    """Render the stored template with quoted Cyrillic params and redirect."""
    target = await track_slot_click(
        db, brand=brand, model=model, size=size, discipline=discipline
    )
    if target is None:
        raise HTTPException(status_code=503, detail=SLOT_UNAVAILABLE)
    return RedirectResponse(target, status_code=status.HTTP_302_FOUND)
