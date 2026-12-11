"""First-party funnel telemetry model (anonymous, 152-FZ safe).

Only three caller-supplied values are stored: a whitelisted event name, a
discipline and a short free-form ``meta`` note. No Telegram id, no IP address,
no raw ``tgWebAppData`` and no other personal data ever reaches this table.
"""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import DateTime, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base


def _utcnow() -> datetime:
    """Timezone-aware UTC timestamp (never the server's local clock)."""
    return datetime.now(timezone.utc)


class TelemetryEvent(Base):
    """One anonymized funnel event: `app_open`, `calculate_size`, ..."""

    __tablename__ = "telemetry_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    event_name: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    discipline: Mapped[str | None] = mapped_column(String(20), nullable=True)
    #: Compact `brand=Shulz;size=M` note built from the frontend whitelist.
    meta: Mapped[str | None] = mapped_column(String(120), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow, index=True
    )
