"""Admin JSON bulk import: geometric sanity gate plus deduplication."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.geometry.models import FrameGeometry
from app.modules.geometry.schemas import FrameImportItem, JsonImportResponse
from app.modules.geometry.services.sanity_check import validate_geometry_sanity

IMPORT_MODERATION_STATUS = "approved"


async def _already_exists(
    db: AsyncSession,
    brand: str,
    model: str,
    size_label: str,
    model_year: int | None,
) -> bool:
    """Return ``True`` when ``(brand, model, size_label, model_year)`` already exists.

    ``model_year`` is part of the key so the same brand/model/size can coexist for
    several years (e.g. Welt G100 2026 current vs. the 2025 archive row). ``NULL``
    years match only ``NULL`` rows — SQL ``=`` never matches ``NULL``.
    """
    year_filter = (
        FrameGeometry.model_year.is_(None)
        if model_year is None
        else FrameGeometry.model_year == model_year
    )
    stmt = (
        select(FrameGeometry.id)
        .where(FrameGeometry.brand == brand)
        .where(FrameGeometry.model == model)
        .where(FrameGeometry.size_label == size_label)
        .where(year_filter)
        .limit(1)
    )
    return await db.scalar(stmt) is not None


async def import_frames_from_json(
    db: AsyncSession,
    items: list[FrameImportItem],
    author_id: int = 0,
) -> JsonImportResponse:
    """Validate every frame geometrically, then insert the non-duplicate ones.

    A single geometric failure rejects the whole batch (the batch is usually one
    brand/model family, so monotonicity checks only make sense on the full set).
    Rows are stored pre-approved because the payload comes from a trusted admin.
    """
    raw_dicts = [item.model_dump(mode="json") for item in items]
    is_valid, errors = validate_geometry_sanity(raw_dicts)
    if not is_valid:
        return JsonImportResponse(inserted=0, skipped_duplicates=0, errors=errors)

    inserted = 0
    skipped_duplicates = 0
    for item in items:
        if await _already_exists(
            db, item.brand, item.model, item.size_label, item.model_year
        ):
            skipped_duplicates += 1
            continue
        payload = item.model_dump(mode="json")
        db.add(
            FrameGeometry(
                **payload,
                moderation_status=IMPORT_MODERATION_STATUS,
                author_telegram_id=author_id,
            )
        )
        inserted += 1

    await db.commit()
    return JsonImportResponse(
        inserted=inserted, skipped_duplicates=skipped_duplicates, errors=[]
    )
