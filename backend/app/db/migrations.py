"""Idempotent schema migrations for databases created by an older release.

``Base.metadata.create_all`` only creates missing *tables*: a column added to an
existing model is never created. The v2.0 geometry contour fields therefore need
an explicit ``ALTER TABLE`` on every boot of a pre-v2 database.
"""

from __future__ import annotations

from sqlalchemy import text
from sqlalchemy.engine import Connection
from sqlalchemy.ext.asyncio import AsyncEngine

FRAME_TABLE = "frame_geometries"
#: ``(column, SQLite type)`` pairs introduced in schema v2.0. Every field is
#: nullable, so the legacy 16-field rows stay valid with ``NULL`` contours.
ADDED_FRAME_COLUMNS: tuple[tuple[str, str], ...] = (
    ("seat_tube_mm", "INTEGER"),
    ("head_tube_mm", "INTEGER"),
    ("chainstay_mm", "INTEGER"),
    ("bb_drop_mm", "FLOAT"),
    ("fork_rake_mm", "FLOAT"),
    ("front_center_mm", "FLOAT"),
    ("trail_mm", "FLOAT"),
)


def _table_columns(connection: Connection, table: str) -> set[str]:
    """Return the column names of ``table`` (empty set when it does not exist)."""
    rows = connection.execute(text(f"PRAGMA table_info({table})")).all()
    return {row[1] for row in rows}


def apply_frame_migrations(connection: Connection) -> list[str]:
    """Add every missing v2.0 contour column and return the names that were added."""
    existing = _table_columns(connection, FRAME_TABLE)
    if not existing:  # fresh DB: ``create_all`` owns the whole schema
        return []
    added: list[str] = []
    for column, sql_type in ADDED_FRAME_COLUMNS:
        if column in existing:
            continue
        connection.execute(
            text(f"ALTER TABLE {FRAME_TABLE} ADD COLUMN {column} {sql_type}")
        )
        added.append(column)
    return added


async def run_schema_migrations(engine: AsyncEngine) -> list[str]:
    """Upgrade an existing SQLite database in place (idempotent, no-op elsewhere).

    Returns the list of added columns — empty on a second call, which is what
    keeps the container entrypoint safe to run on every restart.
    """
    if engine.dialect.name != "sqlite":
        return []
    async with engine.begin() as connection:
        return await connection.run_sync(apply_frame_migrations)
