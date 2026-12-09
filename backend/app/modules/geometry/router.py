"""REST endpoints for the geometry module (Stage 1 MVP)."""

from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.concurrency import run_in_threadpool

from app.core.config import settings
from app.core.security import verify_telegram_init_data
from app.db.session import get_db
from app.modules.geometry.models import FrameGeometry
from app.modules.geometry.schemas import (
    DisciplineEnum,
    DreamCardRequest,
    FrameCatalogItemDTO,
    JsonImportRequest,
    JsonImportResponse,
    MatchRequest,
    MatchResponse,
)
from app.modules.geometry.services.card_generator import render_dream_bike_card
from app.modules.geometry.services.importer import import_frames_from_json
from app.modules.geometry.services.matching import find_matching_bikes

router = APIRouter(prefix="/api/v1/geometry", tags=["geometry"])

_PNG_HEADERS = {"Content-Disposition": 'inline; filename="dream-bike.png"'}


@router.post(
    "/dream-card",
    response_class=Response,
    responses={200: {"content": {"image/png": {}}, "description": "Rendered PNG card"}},
    summary="Render a shareable Dream Bike card",
)
async def generate_dream_card(req: DreamCardRequest) -> Response:
    """Render the 1080x1350 PNG card off the event loop and stream it back."""
    png_bytes = await run_in_threadpool(render_dream_bike_card, req)
    return Response(content=png_bytes, media_type="image/png", headers=_PNG_HEADERS)


@router.post(
    "/match",
    response_model=MatchResponse,
    summary="Find best matching frames for the rider",
)
async def match_frames(
    req: MatchRequest,
    db: AsyncSession = Depends(get_db),
) -> MatchResponse:
    """Return the top-5 frame matches plus the closest Dream Bike benchmark."""
    return await find_matching_bikes(db, req)


@router.get(
    "/frames",
    response_model=list[FrameCatalogItemDTO],
    summary="List approved frames for the Frame Directory & Comparison tab",
)
async def list_frames(
    discipline: Optional[DisciplineEnum] = None,
    db: AsyncSession = Depends(get_db),
) -> list[FrameCatalogItemDTO]:
    """Return all approved frames, optionally filtered by discipline."""
    stmt = select(FrameGeometry).where(FrameGeometry.moderation_status == "approved")
    if discipline is not None:
        stmt = stmt.where(FrameGeometry.discipline == discipline.value)
    stmt = stmt.order_by(
        FrameGeometry.brand, FrameGeometry.model, FrameGeometry.stack_mm
    )
    rows = (await db.scalars(stmt)).all()
    return [
        FrameCatalogItemDTO.model_validate(row, from_attributes=True) for row in rows
    ]


@router.post(
    "/import-json",
    response_model=JsonImportResponse,
    summary="Admin bulk import of frame geometries from a JSON payload",
)
async def import_json_frames(
    req: JsonImportRequest,
    x_telegram_init_data: str = Header(default=""),
    db: AsyncSession = Depends(get_db),
) -> JsonImportResponse:
    """Verify admin auth, run the geometric sanity gate and insert new frames."""
    telegram_id = verify_telegram_init_data(x_telegram_init_data, settings.BOT_TOKEN)
    if telegram_id is None:
        raise HTTPException(status_code=401, detail="Invalid Telegram auth")
    admin_chat_id = settings.ADMIN_CHAT_ID
    if admin_chat_id != 0 and telegram_id != admin_chat_id:
        raise HTTPException(status_code=403, detail="Admin access required")
    return await import_frames_from_json(db, req.frames, author_id=telegram_id)

