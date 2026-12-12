"""pytest suite for schema v2.0 (7 contour fields + ``city`` discipline).

Run from ``backend/``: ``.venv\\Scripts\\python.exe -m pytest tests\\test_schema_v2.py -q``
"""

from __future__ import annotations

import asyncio
import os
import sqlite3
import subprocess
import sys
from pathlib import Path

from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

# The engine is built at import time, so the DSN must be set before the app
# modules are imported — this keeps the developer's ``velogarage.db`` untouched.
SCRATCH_DB = BACKEND_ROOT / "velogarage_schema_v2_test.db"
os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{SCRATCH_DB.as_posix()}"
SCRATCH_DB.unlink(missing_ok=True)

from app.db import session as db_session  # noqa: E402
from app.db.migrations import ADDED_FRAME_COLUMNS  # noqa: E402
from app.db.session import Base, get_db  # noqa: E402
from app.modules.geometry import models  # noqa: F401,E402
from app.modules.geometry.router import router as geometry_router  # noqa: E402
from app.modules.geometry.schemas import FrameImportItem  # noqa: E402
from app.modules.geometry.services.importer import import_frames_from_json  # noqa: E402
from scripts.entrypoint import EXPECTED_CATALOG_SIZE  # noqa: E402

CONTOUR_COLUMNS = tuple(name for name, _ in ADDED_FRAME_COLUMNS)
NEW_VALUES = {"seat_tube_mm": 580, "head_tube_mm": 130, "chainstay_mm": 400,
              "bb_drop_mm": 50.0, "fork_rake_mm": 36.0,
              "front_center_mm": 590.0, "trail_mm": 56.0}
# Nine shared extras + brand/model/discipline/size/stack/reach/ett = 16 fields.
METRICS = {"claimed_min_height_cm": 165, "claimed_max_height_cm": 175,
           "sta_deg": 74.0, "hta_deg": 71.0, "standover_mm": 780,
           "wheelbase_mm": 1080, "is_dream_benchmark": False,
           "is_current_market": True, "model_year": 2026}
CITY_FRAME = {**METRICS, "brand": "Aspect", "model": "Glider", "discipline": "city",
              "size_label": "M", "stack_mm": 586, "reach_mm": 432, "ett_mm": 600,
              **NEW_VALUES}
LEGACY_FRAME = {**METRICS, "brand": "Tsunami", "model": "SNM100",
                "discipline": "road", "size_label": "S", "stack_mm": 483,
                "reach_mm": 377, "ett_mm": 520}


def _columns(path: Path) -> list[str]:
    with sqlite3.connect(path) as connection:
        return [r[1] for r in connection.execute("PRAGMA table_info(frame_geometries)")]


def _session_override(session_factory):
    async def _dependency():
        async with session_factory() as db:
            yield db

    return _dependency


def test_init_db_upgrades_a_pre_v2_sqlite_database(tmp_path, monkeypatch):
    """``init_db()`` adds all seven columns to an existing pre-v2.0 table."""
    db_path = tmp_path / "legacy.db"
    engine = create_async_engine(f"sqlite+aiosqlite:///{db_path.as_posix()}")
    monkeypatch.setattr(db_session, "engine", engine)

    async def scenario() -> None:
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)
            for name in CONTOUR_COLUMNS:  # roll back to the 16-field schema
                await connection.execute(
                    text(f"ALTER TABLE frame_geometries DROP COLUMN {name}")
                )
        assert set(CONTOUR_COLUMNS).isdisjoint(_columns(db_path))
        await db_session.init_db()
        await db_session.init_db()  # second boot is a no-op
        await engine.dispose()

    asyncio.run(scenario())
    assert len(CONTOUR_COLUMNS) == 7
    assert set(CONTOUR_COLUMNS) <= set(_columns(db_path))


def test_city_and_legacy_imports_serialize_via_api(tmp_path):
    """A 23-field city frame and a 16-field legacy frame import and serialize."""
    assert (len(CITY_FRAME), len(LEGACY_FRAME)) == (23, 16)
    engine = create_async_engine(f"sqlite+aiosqlite:///{(tmp_path / 'imports.db').as_posix()}")
    session_factory = async_sessionmaker(engine, expire_on_commit=False)

    async def scenario():
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)
        async with session_factory() as db:
            city = await import_frames_from_json(
                db, [FrameImportItem.model_validate(CITY_FRAME)]
            )
            legacy = await import_frames_from_json(
                db, [FrameImportItem.model_validate(LEGACY_FRAME)]
            )
        app = FastAPI()
        app.include_router(geometry_router)
        app.dependency_overrides[get_db] = _session_override(session_factory)
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://testserver"
        ) as client:
            city_rows = (
                await client.get("/api/v1/geometry/frames", params={"discipline": "city"})
            ).json()
            all_rows = (await client.get("/api/v1/geometry/frames")).json()
        await engine.dispose()
        return city, legacy, city_rows, all_rows

    city_result, legacy_result, city_rows, all_rows = asyncio.run(scenario())
    assert (city_result.inserted, city_result.errors) == (1, [])
    assert (legacy_result.inserted, legacy_result.errors) == (1, [])
    assert [row["discipline"] for row in city_rows] == ["city"]
    assert {name: city_rows[0][name] for name in NEW_VALUES} == NEW_VALUES
    legacy_row = next(row for row in all_rows if row["brand"] == "Tsunami")
    assert all(legacy_row[name] is None for name in CONTOUR_COLUMNS)
    assert legacy_row["stack_mm"] == 483


def test_entrypoint_bootstrap_strict_reaches_expected_catalog(tmp_path):
    """The production bootstrap must seed the pinned v2.0 catalogue size."""
    db_path = tmp_path / "bootstrap.db"
    env = {**os.environ, "DATABASE_URL": f"sqlite+aiosqlite:///{db_path.as_posix()}",
           "BOT_TOKEN": "", "ADMIN_CHAT_ID": "0", "PYTHONIOENCODING": "utf-8"}
    result = subprocess.run(
        [sys.executable, "scripts/entrypoint.py", "--bootstrap-only", "--strict"],
        cwd=BACKEND_ROOT, env=env, capture_output=True, text=True,
        encoding="utf-8", timeout=900,
    )
    output = f"{result.stdout}{result.stderr}"
    assert result.returncode == 0, output[-2000:]
    expected_line = f"{EXPECTED_CATALOG_SIZE} frames in DB, {EXPECTED_CATALOG_SIZE} expected"
    assert expected_line in output
    with sqlite3.connect(db_path) as connection:
        total = connection.execute("SELECT COUNT(*) FROM frame_geometries").fetchone()[0]
        columns = [r[1] for r in connection.execute("PRAGMA table_info(frame_geometries)")]
    assert total == EXPECTED_CATALOG_SIZE
    assert set(CONTOUR_COLUMNS) <= set(columns)

