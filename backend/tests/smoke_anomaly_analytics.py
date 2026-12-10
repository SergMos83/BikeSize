"""Dependency-free smoke test for T29: the `is_anomaly` analytics flag.

Run from the repo root:
    backend\\.venv\\Scripts\\python.exe backend\\tests\\smoke_anomaly_analytics.py

Covers the acceptance criteria (pytest is not installed in the venv):
1. `MatchRequest` defaults `is_anomaly` to `False` — ordinary riders stay clean.
2. A raw analytics insert that omits the column lands on `False`
   (server default), so legacy writers keep working.
3. `find_matching_bikes` persists `is_anomaly=True` for Velomutant / Slenderman
   test runs, so B2B demand queries can filter them out.
"""

from __future__ import annotations

import asyncio
import os
import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_ROOT))

TEST_DB = BACKEND_ROOT / "velogarage_test_t29.db"
os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{TEST_DB.as_posix()}"

from sqlalchemy import select, text  # noqa: E402

from app.db.session import AsyncSessionLocal, Base, engine  # noqa: E402
from app.modules.geometry.models import FitAnalyticsLog, FrameGeometry  # noqa: E402
from app.modules.geometry.schemas import MatchRequest  # noqa: E402
from app.modules.geometry.services.matching import find_matching_bikes  # noqa: E402

BASE_REQUEST = {
    "discipline": "gravel",
    "height_cm": 178,
    "inseam_cm": 84.0,
    "target_stack_mm": 580,
    "target_reach_mm": 382,
}


async def _reset_schema() -> None:
    """Recreate a throwaway SQLite schema from the current models."""
    await engine.dispose()
    if TEST_DB.exists():
        TEST_DB.unlink()
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)


async def test_request_default_is_clean() -> None:
    """Criterion 1: the schema defaults the flag to `False` and accepts `True`."""
    request = MatchRequest(**BASE_REQUEST)
    assert request.is_anomaly is False, request.is_anomaly
    flagged = MatchRequest(**BASE_REQUEST, is_anomaly=True)
    assert flagged.is_anomaly is True, flagged.is_anomaly


async def test_raw_insert_defaults_to_false() -> None:
    """Criterion 2: an insert without the column stores `False`."""
    async with AsyncSessionLocal() as db:
        await db.execute(
            text(
                "INSERT INTO fit_analytics_logs "
                "(id, discipline, height_cm, inseam_cm, target_stack_mm, "
                "target_reach_mm, matches_found, created_at) "
                "VALUES ('raw-log', 'road', 178, 84.0, 560, 380, 0, "
                "'2026-01-01 00:00:00')"
            )
        )
        await db.commit()
        row = await db.get(FitAnalyticsLog, "raw-log")
        assert row is not None, "raw analytics insert failed"
        assert row.is_anomaly is False, row.is_anomaly


async def test_match_logs_the_anomaly_flag() -> None:
    """Criterion 3: `/match` writes `is_anomaly` per request."""
    async with AsyncSessionLocal() as db:
        db.add(
            FrameGeometry(
                brand="T29",
                model="Anomaly",
                discipline="gravel",
                size_label="M",
                stack_mm=582,
                reach_mm=384,
                ett_mm=560,
                moderation_status="approved",
                is_current_market=True,
                author_telegram_id=0,
            )
        )
        await db.commit()

        clean = await find_matching_bikes(db, MatchRequest(**BASE_REQUEST))
        assert len(clean.matches) == 1, clean.matches
        anomaly = await find_matching_bikes(
            db, MatchRequest(**BASE_REQUEST, is_anomaly=True)
        )
        assert anomaly.matches[0].model == "Anomaly", anomaly.matches

        logs = (
            await db.scalars(
                select(FitAnalyticsLog).order_by(FitAnalyticsLog.created_at)
            )
        ).all()
        flags = {log.is_anomaly for log in logs if log.id != "raw-log"}
        assert flags == {False, True}, flags

        clean_only = (
            await db.scalars(
                select(FitAnalyticsLog).where(FitAnalyticsLog.is_anomaly.is_(False))
            )
        ).all()
        assert all(log.is_anomaly is False for log in clean_only), clean_only


async def main() -> None:
    await _reset_schema()
    tests = (
        test_request_default_is_clean,
        test_raw_insert_defaults_to_false,
        test_match_logs_the_anomaly_flag,
    )
    for test in tests:
        await test()
        print(f"PASS {test.__name__}")
    await engine.dispose()
    if TEST_DB.exists():
        TEST_DB.unlink()
    print("ALL T29 SMOKE CHECKS PASSED")


if __name__ == "__main__":
    asyncio.run(main())
