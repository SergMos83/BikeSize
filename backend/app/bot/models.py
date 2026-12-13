"""VeloGarage Hub ORM models and their idempotent SQLite bootstrap.

``bot_users`` stores the first deep-link attribution of every rider and
``bot_events`` is the append-only hub funnel log (``bot_start``, community and
support clicks). ``ensure_bot_tables`` mirrors ``app.db.migrations``: it runs
``Base.metadata.create_all`` and then heals a pre-existing table with
``PRAGMA table_info`` + ``ALTER TABLE ADD COLUMN``, so it is safe on every boot.
"""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import (
    BigInteger,
    Boolean,
    DateTime,
    Integer,
    String,
    Text,
)
from sqlalchemy import text as sa_text
from sqlalchemy.engine import Connection
from sqlalchemy.ext.asyncio import AsyncEngine
from sqlalchemy.orm import Mapped, mapped_column

from app.bot.config import DEFAULT_BOT_NAME
from app.db.session import Base


def _utcnow() -> datetime:
    """Timezone-aware UTC timestamp (never the server's local clock)."""
    return datetime.now(timezone.utc)


class BotUser(Base):
    """One rider known to the bot; `ref_source` keeps the first deep link."""

    __tablename__ = "bot_users"

    user_id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    username: Mapped[str | None] = mapped_column(String(64), nullable=True)
    first_name: Mapped[str | None] = mapped_column(String(128), nullable=True)
    #: Campaign / deep-link payload of the very first `/start` (never rewritten).
    ref_source: Mapped[str | None] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow
    )
    last_active_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow
    )
    is_blocked: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=sa_text("false")
    )
    #: Bot that delivered the latest update (`tpc` / `bikeapp`); drives broadcasts.
    last_bot_name: Mapped[str] = mapped_column(
        Text,
        nullable=False,
        default=DEFAULT_BOT_NAME,
        server_default=sa_text(f"'{DEFAULT_BOT_NAME}'"),
    )
    #: Every bot the rider ever talked to, comma-separated (`tpc,bikeapp`).
    bots_seen: Mapped[str] = mapped_column(
        Text,
        nullable=False,
        default=DEFAULT_BOT_NAME,
        server_default=sa_text(f"'{DEFAULT_BOT_NAME}'"),
    )


class BotEvent(Base):
    """One hub event: `bot_start`, `click_community_group`, `click_support`…"""

    __tablename__ = "bot_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int | None] = mapped_column(
        BigInteger, nullable=True, index=True
    )
    event_name: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    #: Bot whose update produced the event (`tpc` / `bikeapp`).
    bot_name: Mapped[str] = mapped_column(
        Text,
        nullable=False,
        default=DEFAULT_BOT_NAME,
        server_default=sa_text(f"'{DEFAULT_BOT_NAME}'"),
    )
    ref_source: Mapped[str | None] = mapped_column(String(64), nullable=True)
    #: Compact JSON payload (`{"stars": 50}`); ``NULL`` for a plain event.
    meta_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow, index=True
    )


#: Columns an earlier preview of the hub tables may miss. ``create_all`` never
#: alters an existing table, so ``ensure_bot_tables`` adds them in place.
BOT_TABLE_COLUMNS: dict[str, tuple[tuple[str, str], ...]] = {
    "bot_users": (
        ("username", "VARCHAR(64)"),
        ("first_name", "VARCHAR(128)"),
        ("ref_source", "VARCHAR(64)"),
        ("last_active_at", "DATETIME"),
        ("is_blocked", "BOOLEAN NOT NULL DEFAULT 0"),
        ("last_bot_name", "TEXT NOT NULL DEFAULT 'tpc'"),
        ("bots_seen", "TEXT NOT NULL DEFAULT 'tpc'"),
    ),
    "bot_events": (
        ("ref_source", "VARCHAR(64)"),
        ("meta_json", "TEXT"),
        ("bot_name", "TEXT NOT NULL DEFAULT 'tpc'"),
    ),
}


def _table_columns(connection: Connection, table: str) -> set[str]:
    """Column names of ``table`` (an empty set when the table does not exist)."""
    rows = connection.execute(sa_text(f"PRAGMA table_info({table})")).all()
    return {row[1] for row in rows}


def apply_bot_migrations(connection: Connection) -> list[str]:
    """Add every missing hub column and return the ``table.column`` names added."""
    added: list[str] = []
    for table, columns in BOT_TABLE_COLUMNS.items():
        existing = _table_columns(connection, table)
        if not existing:  # fresh table: ``create_all`` wrote every column
            continue
        for column, sql_type in columns:
            if column in existing:
                continue
            connection.execute(
                sa_text(f"ALTER TABLE {table} ADD COLUMN {column} {sql_type}")
            )
            added.append(f"{table}.{column}")
    return added


async def ensure_bot_tables(engine: AsyncEngine) -> list[str]:
    """Create ``bot_users`` / ``bot_events`` and heal old tables (idempotent).

    Returns the added ``table.column`` names — empty on a second call, which is
    what keeps the FastAPI lifespan and the container entrypoint restart-safe.
    """
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
        if engine.dialect.name != "sqlite":
            return []
        return await connection.run_sync(apply_bot_migrations)
