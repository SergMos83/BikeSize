"""Async SQLAlchemy engine, session factory and FastAPI dependency."""

from collections.abc import AsyncGenerator

from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase

from app.core.config import settings
from app.db.migrations import run_schema_migrations
from app.db.sqlite_pragmas import configure_sqlite

engine = create_async_engine(settings.DATABASE_URL, echo=False)

# WAL + busy_timeout so concurrent writers queue instead of failing.
configure_sqlite(engine.sync_engine)

AsyncSessionLocal = async_sessionmaker(engine, expire_on_commit=False)


class Base(DeclarativeBase):
    """Declarative base shared by all ORM models."""


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """Yield a database session and guarantee it is closed."""
    async with AsyncSessionLocal() as session:
        yield session


async def init_db() -> None:
    """Create all tables declared on Base metadata, then upgrade old schemas."""
    # Imported lazily (avoids a circular import) so non-module models such as
    # ``app.models.telemetry.TelemetryEvent`` are registered before create_all.
    from app import models  # noqa: F401

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    # ``create_all`` never adds columns to an existing table, so a database
    # created before schema v2.0 gets the seven contour fields here.
    await run_schema_migrations(engine)
