"""Dependency-free smoke test for T19: current-market vs. archive frame split.

Run from the repo root:
    backend\\.venv\\Scripts\\python.exe backend\\tests\\smoke_market_split.py

Covers the three acceptance criteria (pytest is not installed in the venv):
1. Importing a payload without ``is_current_market`` stores ``True``.
2. Archive frames (``is_current_market=False``) never surface in Body Fit,
   except Dream Bike benchmarks.
3. The catalog still lists archive frames with ``is_current_market`` and
   ``model_year`` exposed.
"""

from __future__ import annotations

import asyncio
import os
import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_ROOT))

TEST_DB = BACKEND_ROOT / "velogarage_test.db"
os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{TEST_DB.as_posix()}"

from pydantic import ValidationError  # noqa: E402
from sqlalchemy import select, text  # noqa: E402

from app.db.session import AsyncSessionLocal, Base, engine  # noqa: E402
from app.modules.geometry.models import FrameGeometry  # noqa: E402
from app.modules.geometry.router import list_frames  # noqa: E402
from app.modules.geometry.schemas import FrameImportItem, MatchRequest  # noqa: E402
from app.modules.geometry.services.importer import import_frames_from_json  # noqa: E402
from app.modules.geometry.services.matching import find_matching_bikes  # noqa: E402

MATCH_REQ = MatchRequest(
    discipline="gravel",
    height_cm=178,
    inseam_cm=84.0,
    target_stack_mm=580,
    target_reach_mm=382,
)

IMPORT_PAYLOAD = {
    "brand": "T19",
    "model": "Import",
    "discipline": "gravel",
    "size_label": "M",
    "stack_mm": 580,
    "reach_mm": 382,
    "ett_mm": 560,
}


def _frame(**overrides) -> dict:
    """Build a valid ``FrameGeometry`` payload for direct ORM inserts."""
    payload = {
        "brand": "T19",
        "model": "Current",
        "discipline": "gravel",
        "size_label": "M",
        "stack_mm": 582,
        "reach_mm": 384,
        "ett_mm": 560,
        "claimed_min_height_cm": 172,
        "claimed_max_height_cm": 182,
        "moderation_status": "approved",
        "is_dream_benchmark": False,
        "is_current_market": True,
        "author_telegram_id": 0,
    }
    payload.update(overrides)
    return payload


async def _reset_schema() -> None:
    await engine.dispose()
    if TEST_DB.exists():
        TEST_DB.unlink()
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)



async def test_server_default_true() -> None:
    """Criterion 1 (DB layer): a raw insert omitting the flag lands on ``True``."""
    async with AsyncSessionLocal() as db:
        await db.execute(
            text(
                "INSERT INTO frame_geometries "
                "(id, brand, model, discipline, size_label, stack_mm, reach_mm, "
                "ett_mm, is_dream_benchmark, moderation_status, author_telegram_id, "
                "created_at) "
                "VALUES ('raw-default', 'Raw', 'NoFlag', 'gravel', 'M', 560, 370, "
                "540, 0, 'approved', 0, '2026-01-01 00:00:00')"
            )
        )
        await db.commit()
        row = await db.get(FrameGeometry, "raw-default")
        assert row is not None, "raw insert failed"
        assert row.is_current_market is True, row.is_current_market
        assert row.model_year is None, row.model_year


async def test_import_defaults_and_year_bounds() -> None:
    """Criterion 1 (API layer): import payload without the flag stores ``True``."""
    item = FrameImportItem.model_validate(IMPORT_PAYLOAD)
    assert item.is_current_market is True
    assert item.model_year is None
    dated = {**IMPORT_PAYLOAD, "model_year": 2019}
    assert FrameImportItem.model_validate(dated).model_year == 2019

    for bad_year in (1989, 2031):
        try:
            FrameImportItem.model_validate({**IMPORT_PAYLOAD, "model_year": bad_year})
        except ValidationError:
            continue
        raise AssertionError(f"model_year={bad_year} must be rejected")

    async with AsyncSessionLocal() as db:
        result = await import_frames_from_json(db, [item])
        assert result.inserted == 1, result.errors
        row = await db.scalar(
            select(FrameGeometry).where(FrameGeometry.model == "Import")
        )
        assert row is not None, "imported frame missing"
        assert row.is_current_market is True, row.is_current_market
        assert row.model_year is None, row.model_year


async def test_body_fit_excludes_archive() -> None:
    """Criterion 2: Body Fit skips archives but keeps archived benchmarks."""
    async with AsyncSessionLocal() as db:
        db.add_all(
            [
                FrameGeometry(**_frame()),
                FrameGeometry(
                    **_frame(model="Archive", is_current_market=False, model_year=2016)
                ),
                FrameGeometry(
                    **_frame(
                        model="ClassicBenchmark",
                        stack_mm=600,
                        reach_mm=380,
                        is_dream_benchmark=True,
                        is_current_market=False,
                        model_year=2004,
                    )
                ),
            ]
        )
        await db.commit()

        response = await find_matching_bikes(db, MATCH_REQ)
        models = [match.model for match in response.matches]
        assert "Current" in models, models
        assert "Archive" not in models, f"archive frame leaked into matches: {models}"
        assert response.dream_bike is not None, "archived Dream Bike benchmark dropped"
        assert response.dream_bike.model == "ClassicBenchmark", response.dream_bike


async def test_catalog_includes_archive() -> None:
    """Criterion 3: catalog lists archive frames with the new fields exposed."""
    async with AsyncSessionLocal() as db:
        catalog = await list_frames(None, db)
        archived = [item for item in catalog if not item.is_current_market]
        assert archived, "catalog dropped archive frames"
        by_model = {item.model: item for item in catalog}
        assert by_model["Archive"].model_year == 2016, by_model["Archive"].model_year
        assert by_model["Current"].is_current_market is True
        assert by_model["Archive"].is_current_market is False


async def main() -> None:
    await _reset_schema()
    tests = (
        test_server_default_true,
        test_import_defaults_and_year_bounds,
        test_body_fit_excludes_archive,
        test_catalog_includes_archive,
    )
    for test in tests:
        await test()
        print(f"PASS {test.__name__}")
    await engine.dispose()
    if TEST_DB.exists():
        TEST_DB.unlink()
    print("ALL T19 SMOKE CHECKS PASSED")


if __name__ == "__main__":
    asyncio.run(main())
