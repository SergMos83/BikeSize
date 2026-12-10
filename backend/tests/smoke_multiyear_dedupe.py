"""Dependency-free smoke test for the year-aware frame dedupe.

Run from the repo root:
    backend\\.venv\\Scripts\\python.exe backend\\tests\\smoke_multiyear_dedupe.py

Covers the multi-year import rule: the import pipeline deduplicates on
``(brand, model, size_label, model_year)`` instead of
``(brand, model, size_label)``, so a 2026 current-market frame and its 2025
archive sibling are both stored.
"""

from __future__ import annotations

import asyncio
import os
import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_ROOT))

TEST_DB = BACKEND_ROOT / "velogarage_dedupe_test.db"
os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{TEST_DB.as_posix()}"

from sqlalchemy import func, select  # noqa: E402

from app.db.session import AsyncSessionLocal, Base, engine  # noqa: E402
from app.modules.geometry.models import FrameGeometry  # noqa: E402
from app.modules.geometry.schemas import FrameImportItem  # noqa: E402
from app.modules.geometry.services.importer import import_frames_from_json  # noqa: E402


def _item(model_year: int | None, **overrides) -> FrameImportItem:
    """Build one valid Welt G100 import row for the given model year."""
    payload = {
        "brand": "Welt",
        "model": "G100",
        "discipline": "gravel",
        "size_label": "M",
        "stack_mm": 616,
        "reach_mm": 393,
        "ett_mm": 576,
        "is_current_market": True,
        "model_year": model_year,
    }
    payload.update(overrides)
    return FrameImportItem.model_validate(payload)


async def _reset_schema() -> None:
    await engine.dispose()
    if TEST_DB.exists():
        TEST_DB.unlink()
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)


async def _row_count() -> int:
    async with AsyncSessionLocal() as db:
        return await db.scalar(select(func.count(FrameGeometry.id))) or 0


async def test_multi_year_rows_coexist() -> None:
    """A 2026 and a 2025 row for the same brand/model/size are both inserted."""
    batch = [_item(2026), _item(2025, is_current_market=False)]
    async with AsyncSessionLocal() as db:
        result = await import_frames_from_json(db, batch)
    assert result.inserted == 2, (result.inserted, result.errors)
    assert result.skipped_duplicates == 0, result.skipped_duplicates
    assert await _row_count() == 2, "2025 archive row was swallowed by the dedupe"


async def test_reimport_is_idempotent() -> None:
    """Re-importing the same two years inserts nothing and skips both rows."""
    batch = [_item(2026), _item(2025, is_current_market=False)]
    async with AsyncSessionLocal() as db:
        result = await import_frames_from_json(db, batch)
    assert result.inserted == 0, result.inserted
    assert result.skipped_duplicates == 2, result.skipped_duplicates
    assert await _row_count() == 2, await _row_count()


async def test_same_year_duplicate_is_skipped() -> None:
    """Two rows of the same year stay a duplicate of each other."""
    batch = [_item(2026), _item(2026)]
    async with AsyncSessionLocal() as db:
        result = await import_frames_from_json(db, batch)
    assert result.inserted == 0, result.inserted
    assert result.skipped_duplicates == 2, result.skipped_duplicates


async def test_null_year_matches_only_null_rows() -> None:
    """An undated row is its own entry: it coexists with the dated ones."""
    async with AsyncSessionLocal() as db:
        first = await import_frames_from_json(db, [_item(None)])
        second = await import_frames_from_json(db, [_item(None)])
    assert first.inserted == 1, first.errors
    assert second.inserted == 0, second.inserted
    assert second.skipped_duplicates == 1, second.skipped_duplicates
    assert await _row_count() == 3, await _row_count()


async def test_legacy_row_without_year_keeps_its_entry() -> None:
    """A legacy NULL-year row is never matched by an explicit ``model_year`` check."""
    async with AsyncSessionLocal() as db:
        db.add(
            FrameGeometry(
                brand="Welt",
                model="G110",
                discipline="gravel",
                size_label="M",
                stack_mm=616,
                reach_mm=393,
                ett_mm=576,
                is_current_market=True,
                model_year=None,
            )
        )
        await db.commit()
        result = await import_frames_from_json(
            db, [_item(2026, model="G110"), _item(2026, model="G110")]
        )
    assert result.inserted == 1, (result.inserted, result.errors)
    assert result.skipped_duplicates == 1, result.skipped_duplicates


async def main() -> None:
    await _reset_schema()
    tests = (
        test_multi_year_rows_coexist,
        test_reimport_is_idempotent,
        test_same_year_duplicate_is_skipped,
        test_null_year_matches_only_null_rows,
        test_legacy_row_without_year_keeps_its_entry,
    )
    for test in tests:
        await test()
        print(f"PASS {test.__name__}")
    await engine.dispose()
    if TEST_DB.exists():
        TEST_DB.unlink()
    print("ALL MULTI-YEAR DEDUPE SMOKE CHECKS PASSED")


if __name__ == "__main__":
    asyncio.run(main())
