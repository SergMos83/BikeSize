"""SQLAlchemy models for the configurable commercial slot."""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, Integer, String, func, text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base

#: The config table holds exactly one row; every read/write targets this id.
SINGLETON_CONFIG_ID = 1


def _uuid() -> str:
    """Generate a string UUID for primary keys (portable across DB backends)."""
    return str(uuid.uuid4())


class CommercialSlotConfig(Base):
    """Single active commercial slot configuration row."""

    __tablename__ = "commercial_slot_config"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, default=SINGLETON_CONFIG_ID)
    is_active: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default=text("true")
    )
    mode: Mapped[str] = mapped_column(
        String(16), nullable=False, default="b2b_pitch"
    )
    button_text_template: Mapped[str] = mapped_column(
        String(256), nullable=False, default=""
    )
    url_template: Mapped[str] = mapped_column(String(512), nullable=False, default="")
    erid_label: Mapped[str | None] = mapped_column(String(256), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow
    )


class CommercialClickLog(Base):
    """One click on the commercial slot button (CTR analytics)."""

    __tablename__ = "commercial_click_logs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    timestamp: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, default=datetime.utcnow, server_default=func.now()
    )
    mode: Mapped[str] = mapped_column(String(16), nullable=False, default="")
    brand: Mapped[str | None] = mapped_column(String(64), nullable=True)
    model: Mapped[str | None] = mapped_column(String(128), nullable=True)
    size: Mapped[str | None] = mapped_column(String(16), nullable=True)
    discipline: Mapped[str | None] = mapped_column(String(16), nullable=True)
