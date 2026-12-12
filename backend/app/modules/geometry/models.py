"""SQLAlchemy 2.0 ORM models for the geometry module."""

import uuid
from datetime import datetime

from sqlalchemy import BigInteger, Boolean, DateTime, Float, Integer, String, text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base


def _uuid() -> str:
    """Generate a string UUID for primary keys (portable across DB backends)."""
    return str(uuid.uuid4())


class FrameGeometry(Base):
    """Single frame size geometry record (crowdsourced or benchmark)."""

    __tablename__ = "frame_geometries"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    brand: Mapped[str] = mapped_column(String(64), nullable=False)
    model: Mapped[str] = mapped_column(String(128), nullable=False)
    discipline: Mapped[str] = mapped_column(String(16), nullable=False)
    size_label: Mapped[str] = mapped_column(String(16), nullable=False)
    stack_mm: Mapped[int] = mapped_column(Integer, nullable=False)
    reach_mm: Mapped[int] = mapped_column(Integer, nullable=False)
    ett_mm: Mapped[int] = mapped_column(Integer, nullable=False)
    claimed_min_height_cm: Mapped[int | None] = mapped_column(Integer, nullable=True)
    claimed_max_height_cm: Mapped[int | None] = mapped_column(Integer, nullable=True)
    sta_deg: Mapped[float | None] = mapped_column(Float, nullable=True)
    hta_deg: Mapped[float | None] = mapped_column(Float, nullable=True)
    standover_mm: Mapped[int | None] = mapped_column(Integer, nullable=True)
    wheelbase_mm: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # Schema v2.0 contour fields: NULL means "the brand did not publish it",
    # so the legacy 16-field rows keep working unchanged.
    seat_tube_mm: Mapped[int | None] = mapped_column(Integer, nullable=True)
    head_tube_mm: Mapped[int | None] = mapped_column(Integer, nullable=True)
    chainstay_mm: Mapped[int | None] = mapped_column(Integer, nullable=True)
    bb_drop_mm: Mapped[float | None] = mapped_column(Float, nullable=True)
    fork_rake_mm: Mapped[float | None] = mapped_column(Float, nullable=True)
    front_center_mm: Mapped[float | None] = mapped_column(Float, nullable=True)
    trail_mm: Mapped[float | None] = mapped_column(Float, nullable=True)
    is_dream_benchmark: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )
    # Market split: ``False`` marks archive / secondary-market frames that stay
    # visible in the catalog but must never surface in Body Fit matching.
    is_current_market: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=True,
        server_default=text("true"),
    )
    model_year: Mapped[int | None] = mapped_column(
        Integer, nullable=True, default=None
    )
    moderation_status: Mapped[str] = mapped_column(
        String(16), nullable=False, default="approved"
    )
    author_telegram_id: Mapped[int] = mapped_column(
        BigInteger, nullable=False, default=0
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, default=datetime.utcnow
    )


class UserReputation(Base):
    """Crowdsourcing reputation counter per Telegram user."""

    __tablename__ = "user_reputation"

    telegram_id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    approved_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    rejected_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    trust_level: Mapped[str] = mapped_column(
        String(16), nullable=False, default="standard"
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, default=datetime.utcnow
    )


class FitAnalyticsLog(Base):
    """Aggregated fit request log used to detect demand gaps."""

    __tablename__ = "fit_analytics_logs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    discipline: Mapped[str] = mapped_column(String(16), nullable=False)
    height_cm: Mapped[int] = mapped_column(Integer, nullable=False)
    inseam_cm: Mapped[float] = mapped_column(Float, nullable=False)
    target_stack_mm: Mapped[int] = mapped_column(Integer, nullable=False)
    target_reach_mm: Mapped[int] = mapped_column(Integer, nullable=False)
    matches_found: Mapped[int] = mapped_column(Integer, nullable=False)
    # Extreme (Velomutant / Slenderman) proportions: excluded from B2B analytics.
    is_anomaly: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default=text("false"),
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, default=datetime.utcnow
    )
