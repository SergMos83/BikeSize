"""Dependency-free smoke test for the v1.1 ``size_label`` normalization.

Run from the repo root:
    backend\\.venv\\Scripts\\python.exe backend\\tests\\smoke_seed_label_sync.py

Covers the release acceptance criteria (pytest is not installed in the venv):
1. The cleaned Hagen / Stinger / Tsunami seeds carry no bracketed frame number
   that ``WHEEL_SUFFIX_RE`` would misread as a wheel ladder.
2. Every seed family still passes the geometric sanity gate as one ladder.
3. Built-ins + seed rows still add up to the pinned ``EXPECTED_CATALOG_SIZE``.
4. Upgrading a DB that holds old labels imports the new ones, prunes the
   obsolete seed-owned rows, and keeps crowdsourced / built-in rows untouched;
   a second run imports and prunes nothing.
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

from sqlalchemy import select  # noqa: E402

from app.db.session import AsyncSessionLocal, Base, engine  # noqa: E402
from app.modules.geometry.db.seed import INITIAL_FRAMES  # noqa: E402
from app.modules.geometry.models import FrameGeometry  # noqa: E402
from app.modules.geometry.schemas import FrameImportItem  # noqa: E402
from app.modules.geometry.services.importer import import_frames_from_json  # noqa: E402
from app.modules.geometry.services.sanity_check import (  # noqa: E402
    WHEEL_SUFFIX_RE,
    validate_geometry_sanity,
)
from scripts.entrypoint import EXPECTED_CATALOG_SIZE  # noqa: E402
from scripts.load_seeds import (  # noqa: E402
    SEEDS_DIR,
    group_by_family,
    load_seed_items,
    prune_obsolete_rows,
    prune_stale_brand_rows,
)

CLEANED_SEEDS = ("hagen.json", "stinger.json", "tsunami.json")


def _row(
    size_label: str,
    author: int,
    model: str = "Rename",
    year: int | None = 2026,
    brand: str = "Sync",
) -> dict:
    """Build a plausible frame payload for direct ORM inserts / imports."""
    return {
        "brand": brand,
        "model": model,
        "discipline": "gravel",
        "size_label": size_label,
        "stack_mm": 580,
        "reach_mm": 380,
        "ett_mm": 560,
        "is_dream_benchmark": False,
        "is_current_market": True,
        "model_year": year,
        "moderation_status": "approved",
        "author_telegram_id": author,
    }


def _items(*labels: str) -> list[FrameImportItem]:
    """Import payload for the renamed ``Sync / Rename / 2026`` family."""
    return [FrameImportItem.model_validate(_row(label, 0)) for label in labels]


async def _reset_schema() -> None:
    await engine.dispose()
    if TEST_DB.exists():
        TEST_DB.unlink()
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)



async def test_cleaned_seeds_have_no_fake_wheel_groups() -> None:
    """Criterion 1: no cleaned label is mistaken for a bracketed wheel size."""
    offending = [
        item.size_label
        for name in CLEANED_SEEDS
        for item in load_seed_items(SEEDS_DIR / name)
        if WHEEL_SUFFIX_RE.match(item.size_label.upper())
    ]
    assert not offending, offending


async def test_seed_families_pass_the_gate() -> None:
    """Criterion 2: each cleaned family is one monotonic ladder."""
    for name in CLEANED_SEEDS:
        items = load_seed_items(SEEDS_DIR / name)
        for family in group_by_family(items):
            payload = [item.model_dump(mode="json") for item in family]
            is_valid, errors = validate_geometry_sanity(payload)
            assert is_valid, (name, family[0].model, errors)


async def test_catalog_size_is_still_pinned() -> None:
    """Criterion 3: built-ins + every seed row still equal the pinned size."""
    rows = sum(
        len(load_seed_items(path)) for path in sorted(SEEDS_DIR.glob("*.json"))
    )
    assert EXPECTED_CATALOG_SIZE == len(INITIAL_FRAMES) + rows, rows


async def test_upgrade_prunes_renamed_labels() -> None:
    """Criterion 4: renamed rows are pruned; user / built-in rows survive."""
    async with AsyncSessionLocal() as db:
        db.add_all(
            [
                FrameGeometry(**_row("M (500)", 0)),
                FrameGeometry(**_row("L (530)", 0)),
                FrameGeometry(**_row("XXL", 777)),
                FrameGeometry(**_row("M", 0, model="Builtin", year=None)),
            ]
        )
        await db.commit()

    async with AsyncSessionLocal() as db:
        result = await import_frames_from_json(db, _items("M", "L"))
        assert result.inserted == 2, result.errors
        assert await prune_obsolete_rows(db, _items("M", "L")) == 2

        stored = (
            await db.scalars(select(FrameGeometry).where(FrameGeometry.brand == "Sync"))
        ).all()
        labels = sorted(f"{row.model}:{row.size_label}" for row in stored)
        assert labels == ["Builtin:M", "Rename:L", "Rename:M", "Rename:XXL"], labels
        crowd = [row for row in stored if row.author_telegram_id == 777]
        assert [row.size_label for row in crowd] == ["XXL"]

    async with AsyncSessionLocal() as db:
        again = await import_frames_from_json(db, _items("M", "L"))
        assert again.inserted == 0 and again.skipped_duplicates == 2
        assert await prune_obsolete_rows(db, _items("M", "L")) == 0


async def test_brand_sweep_removes_stale_dated_rows() -> None:
    """Criterion 5: a fully valid run retires stale dated rows of a seeded brand."""
    async with AsyncSessionLocal() as db:
        db.add_all(
            [
                FrameGeometry(**_row("M", 0, model="Kept", brand="Branch")),
                FrameGeometry(**_row("M", 0, model="KEPT", brand="Branch")),
                FrameGeometry(**_row("M", 0, model="Retired", brand="Branch")),
                FrameGeometry(**_row("M", 777, model="Retired", brand="Branch")),
                FrameGeometry(
                    **_row("M", 0, model="Builtin", year=None, brand="Branch")
                ),
            ]
        )
        await db.commit()

    items = [
        FrameImportItem.model_validate(_row("M", 0, model="Kept", brand="Branch"))
    ]
    async with AsyncSessionLocal() as db:
        assert await prune_stale_brand_rows(db, items) == 2
        stored = (
            await db.scalars(
                select(FrameGeometry).where(FrameGeometry.brand == "Branch")
            )
        ).all()
        labels = sorted(f"{row.model}:{row.author_telegram_id}" for row in stored)
        assert labels == ["Builtin:0", "Kept:0", "Retired:777"], labels


async def main() -> None:
    await _reset_schema()
    tests = (
        test_cleaned_seeds_have_no_fake_wheel_groups,
        test_seed_families_pass_the_gate,
        test_catalog_size_is_still_pinned,
        test_upgrade_prunes_renamed_labels,
        test_brand_sweep_removes_stale_dated_rows,
    )
    for test in tests:
        await test()
        print(f"PASS {test.__name__}")
    await engine.dispose()
    if TEST_DB.exists():
        TEST_DB.unlink()
    print("ALL v1.1 SIZE-LABEL SYNC SMOKE CHECKS PASSED")


if __name__ == "__main__":
    asyncio.run(main())
