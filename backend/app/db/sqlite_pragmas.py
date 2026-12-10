"""Production SQLite pragmas applied to every freshly opened connection.

WAL lets analytics inserts, Stars webhooks and crowdsourced frame submissions
read/write concurrently; ``busy_timeout`` makes a blocked writer wait instead of
failing with ``database is locked``.
"""

from __future__ import annotations

from typing import Any

from sqlalchemy import event
from sqlalchemy.engine import Engine

SQLITE_DIALECT = "sqlite"
BUSY_TIMEOUT_MS = 5000
SYNCHRONOUS_NORMAL = 1

#: Executed in order on every connection checkout (see ``apply_sqlite_pragmas``).
PRAGMA_STATEMENTS: tuple[str, ...] = (
    "PRAGMA journal_mode=WAL",
    "PRAGMA synchronous=NORMAL",
    f"PRAGMA busy_timeout={BUSY_TIMEOUT_MS}",
)


def apply_sqlite_pragmas(dbapi_connection: Any, _connection_record: Any) -> None:
    """Run the pragma batch on one raw (aiosqlite-adapted) connection."""
    cursor = dbapi_connection.cursor()
    try:
        for statement in PRAGMA_STATEMENTS:
            cursor.execute(statement)
    finally:
        cursor.close()


def configure_sqlite(engine: Engine) -> bool:
    """Attach the pragma listener to a SQLite engine; ``False`` for other backends."""
    if engine.dialect.name != SQLITE_DIALECT:
        return False
    event.listen(engine, "connect", apply_sqlite_pragmas)
    return True
