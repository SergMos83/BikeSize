"""Recreate the local SQLite database from the current SQLAlchemy models.

Usage (from ``backend/``):
    .venv\\Scripts\\python.exe scripts\\recreate_db.py

The local DB is not deployed yet, so a hard reset is the cheapest way to pick up
schema changes such as the T19 ``is_current_market`` / ``model_year`` columns.
Tables are dropped and recreated in place (an unlinking reset fails on Windows
while another process, e.g. a dev server, keeps the file open).
"""

from __future__ import annotations

import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core.config import settings  # noqa: E402
from app.db.session import AsyncSessionLocal, Base, engine  # noqa: E402
from app.modules.geometry.db.seed import seed_initial_frames  # noqa: E402

SQLITE_PREFIX = "sqlite+aiosqlite:///"


async def recreate_database() -> Path:
    """Drop every table, recreate the schema and reseed the catalog."""
    db_path = Path(settings.DATABASE_URL.split(SQLITE_PREFIX)[-1])
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
    async with AsyncSessionLocal() as db:
        inserted = await seed_initial_frames(db)
    async with engine.connect() as conn:
        pragma = await conn.exec_driver_sql("PRAGMA table_info(frame_geometries)")
        columns = [row[1] for row in pragma]
        analytics_pragma = await conn.exec_driver_sql(
            "PRAGMA table_info(fit_analytics_logs)"
        )
        analytics_columns = [row[1] for row in analytics_pragma]
    await engine.dispose()
    missing = {"is_current_market", "model_year"} - set(columns)
    if missing:
        raise RuntimeError(f"Recreated schema misses columns: {sorted(missing)}")
    # T29: extreme (Velomutant / Slenderman) fit requests must be flagged.
    if "is_anomaly" not in analytics_columns:
        raise RuntimeError("Recreated fit_analytics_logs misses the is_anomaly column")
    print(f"Recreated {db_path.resolve()} — seeded {inserted} frames")
    print(f"frame_geometries columns: {', '.join(columns)}")
    print(f"fit_analytics_logs columns: {', '.join(analytics_columns)}")
    return db_path


if __name__ == "__main__":
    asyncio.run(recreate_database())
