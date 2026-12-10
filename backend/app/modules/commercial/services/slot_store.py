"""Persistence for the single commercial slot config row and the click log."""

from __future__ import annotations

from datetime import datetime
from typing import Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.modules.commercial.models import (
    SINGLETON_CONFIG_ID,
    CommercialClickLog,
    CommercialSlotConfig,
)
from app.modules.commercial.schemas import CommercialMode, CommercialSlotUpdate
from app.modules.commercial.services.slot_templates import (
    DEFAULT_BUTTON_TEMPLATES,
    default_button_template,
    default_url_template,
    render_target_url,
    validate_template,
    validate_url_template,
)

FALLBACK_MODE = CommercialMode.B2B_PITCH.value


def _safe_mode(mode: Optional[str]) -> str:
    """Clamp a stored/env mode to one of the supported values."""
    candidate = (mode or "").strip()
    return candidate if candidate in DEFAULT_BUTTON_TEMPLATES else FALLBACK_MODE


def _clean_field(value: Optional[str], limit: int) -> Optional[str]:
    """Trim a click-log field to its column width, empty becomes ``None``."""
    cleaned = (value or "").strip()[:limit]
    return cleaned or None


async def get_slot_config(db: AsyncSession) -> Optional[CommercialSlotConfig]:
    """The single configuration row, if it has been seeded yet."""
    stmt = select(CommercialSlotConfig).order_by(CommercialSlotConfig.id).limit(1)
    return await db.scalar(stmt)


async def ensure_slot_config(db: AsyncSession) -> CommercialSlotConfig:
    """Return the config row, seeding it from ``.env`` defaults when missing."""
    existing = await get_slot_config(db)
    if existing is not None:
        if _heal_templates(existing):
            await db.commit()
            await db.refresh(existing)
        return existing

    mode = _safe_mode(settings.COMMERCIAL_SLOT_MODE)
    config = CommercialSlotConfig(
        id=SINGLETON_CONFIG_ID,
        is_active=settings.COMMERCIAL_SLOT_IS_ACTIVE,
        mode=mode,
        button_text_template=(
            settings.COMMERCIAL_SLOT_BUTTON_TEXT.strip() or default_button_template(mode)
        ),
        url_template=(
            settings.COMMERCIAL_SLOT_URL_TEMPLATE.strip() or default_url_template(mode)
        ),
        erid_label=settings.COMMERCIAL_SLOT_ERID_LABEL.strip() or None,
    )
    db.add(config)
    await db.commit()
    await db.refresh(config)
    return config


def _heal_templates(config: CommercialSlotConfig) -> bool:
    """Backfill blank templates on an older row; ``True`` when something changed."""
    mode = _safe_mode(config.mode)
    changed = False
    if config.mode != mode:
        config.mode = mode
        changed = True
    if not config.button_text_template.strip():
        config.button_text_template = default_button_template(mode)
        changed = True
    if not config.url_template.strip():
        config.url_template = default_url_template(mode)
        changed = True
    return changed


async def apply_slot_update(
    db: AsyncSession, payload: CommercialSlotUpdate
) -> CommercialSlotConfig:
    """Apply an admin partial update; a mode switch also swaps default templates."""
    config = await ensure_slot_config(db)
    provided = payload.model_fields_set
    mode = _safe_mode(config.mode)

    if payload.is_active is not None:
        config.is_active = payload.is_active

    if payload.mode is not None:
        mode = payload.mode.value
        config.mode = mode

    if "button_text_template" in provided:
        text = payload.button_text_template or ""
        validate_template(text, label="button_text_template")
        config.button_text_template = text.strip() or default_button_template(mode)
    elif "mode" in provided:
        config.button_text_template = default_button_template(mode)

    if "url_template" in provided:
        template = payload.url_template or ""
        validate_url_template(template)
        config.url_template = template.strip() or default_url_template(mode)
    elif "mode" in provided:
        config.url_template = default_url_template(mode)

    if "erid_label" in provided:
        config.erid_label = (payload.erid_label or "").strip() or None

    config.updated_at = datetime.utcnow()
    await db.commit()
    await db.refresh(config)
    return config


async def record_click(
    db: AsyncSession,
    *,
    mode: Optional[str] = None,
    brand: Optional[str] = None,
    model: Optional[str] = None,
    size: Optional[str] = None,
    discipline: Optional[str] = None,
) -> CommercialClickLog:
    """Append one CTR row to ``commercial_click_logs``."""
    entry = CommercialClickLog(
        timestamp=datetime.utcnow(),
        mode=(_clean_field(mode, 16) or FALLBACK_MODE),
        brand=_clean_field(brand, 64),
        model=_clean_field(model, 128),
        size=_clean_field(size, 16),
        discipline=_clean_field(discipline, 16),
    )
    db.add(entry)
    await db.commit()
    await db.refresh(entry)
    return entry


async def track_slot_click(
    db: AsyncSession,
    *,
    brand: Optional[str] = None,
    model: Optional[str] = None,
    size: Optional[str] = None,
    discipline: Optional[str] = None,
) -> Optional[str]:
    """Resolve the stored target URL, log the click and return the URL.

    ``None`` means the slot is disabled or its template is unusable: no click is
    logged and the caller answers 404/503 instead of redirecting anywhere.
    """
    config = await ensure_slot_config(db)
    if not config.is_active:
        return None
    target = render_target_url(
        config.url_template,
        brand=brand,
        model=model,
        size=size,
        erid_label=config.erid_label,
    )
    if target is None:
        return None
    await record_click(
        db,
        mode=config.mode,
        brand=brand,
        model=model,
        size=size,
        discipline=discipline,
    )
    return target
