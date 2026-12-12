"""Load frame catalogs from ``seeds/*.json`` into the database.

Usage (from ``backend/``):
    .venv\\Scripts\\python.exe scripts\\load_seeds.py
    .venv\\Scripts\\python.exe scripts\\load_seeds.py outleap.json
    .venv\\Scripts\\python.exe scripts\\load_seeds.py shulz.json outleap.json

With no arguments every ``seeds/*.json`` file is imported. Each file must hold a
JSON array of frame rows accepted by ``FrameImportItem``. Rows go through the
standard import pipeline (geometric sanity gate + ``(brand, model, size_label,
model_year)`` dedupe) and are stored pre-approved (``moderation_status='approved'``)
because the payloads are trusted admin catalog dumps. After a fully valid import
the family is synced with the seed file (renamed ``size_label`` rows are deleted),
and after a fully valid run every dated seed-owned row of a seeded brand is
compared with the union of all files, so a re-parsed brand never keeps models or
years that dropped out of the v2 catalogue. The market flag is derived per row:
single-size ``One Size`` frames are catalog-only (``is_current_market=False`` —
visible in Catalog and Compare, never in Body Fit), every other row keeps the
``is_current_market`` value declared in the JSON.
"""

from __future__ import annotations

import asyncio
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.db.session import AsyncSessionLocal, engine  # noqa: E402
from app.modules.geometry.schemas import FrameImportItem  # noqa: E402
from app.modules.geometry.services.importer import import_frames_from_json  # noqa: E402
from scripts.seed_sync import (  # noqa: E402
    backfill_contour_columns,
    prune_obsolete_rows,
    prune_stale_brand_rows,
)

SEEDS_DIR = Path(__file__).resolve().parents[1] / "seeds"
ONE_SIZE_LABEL = "one size"
# A frame cannot be matched (or stored: ``reach_mm`` is ``NOT NULL``) without
# these columns. Specialized publishes no Reach for the Demo 11 downhill frames,
# so such rows are dropped and reported instead of aborting the whole dump.
REQUIRED_MEASUREMENTS = ("stack_mm", "reach_mm", "ett_mm")


def is_catalog_only(size_label: str) -> bool:
    """Return ``True`` for single-size ``One Size`` frames (Catalog only)."""
    return size_label.strip().lower() == ONE_SIZE_LABEL


def is_measurable(entry: dict) -> bool:
    """Return ``False`` for a row without a published stack / reach / ETT."""
    return all(entry.get(name) is not None for name in REQUIRED_MEASUREMENTS)


def parse_seed_file(path: Path) -> tuple[list[FrameImportItem], int]:
    """Parse one seed file; return its items plus the unmeasurable row count."""
    raw = json.loads(path.read_text(encoding="utf-8"))
    items: list[FrameImportItem] = []
    unmeasurable = 0
    for entry in raw:
        if not is_measurable(entry):
            unmeasurable += 1
            continue
        if is_catalog_only(str(entry.get("size_label", ""))):
            entry = {**entry, "is_current_market": False}
        items.append(FrameImportItem.model_validate(entry))
    return items, unmeasurable


def load_seed_items(path: Path) -> list[FrameImportItem]:
    """Parse one seed file, dropping rows without a required measurement."""
    return parse_seed_file(path)[0]


def group_by_family(items: list[FrameImportItem]) -> list[list[FrameImportItem]]:
    """Split a seed batch into ``(brand, model, model_year)`` families.

    The geometric sanity gate only compares sizes inside one ladder, so a catalog
    dump that mixes brands (or the 2025 and 2026 copy of the same model, which
    repeats the size labels) must be validated family by family.
    """
    families: dict[tuple[str, str, int | None], list[FrameImportItem]] = {}
    for item in items:
        key = (item.brand.strip().lower(), item.model.strip().lower(), item.model_year)
        families.setdefault(key, []).append(item)
    return list(families.values())


def resolve_seed_paths(arguments: list[str]) -> list[Path]:
    """Map CLI arguments (bare name, relative or absolute path) to seed files."""
    if not arguments:
        return sorted(SEEDS_DIR.glob("*.json"))
    resolved: list[Path] = []
    for argument in arguments:
        candidate = Path(argument)
        if not candidate.is_absolute():
            candidate = SEEDS_DIR / argument if (SEEDS_DIR / argument).exists() else candidate
        resolved.append(candidate)
    return resolved


async def import_seed_file(path: Path) -> list[FrameImportItem] | None:
    """Import one seed file and print its counters (``None`` on failure)."""
    if not path.exists():
        print(f"[{path.name}] missing seed file: {path}")
        return None
    try:
        items, unmeasurable = parse_seed_file(path)
    except (json.JSONDecodeError, ValueError) as error:
        print(f"[{path.name}] invalid payload: {error}")
        return None

    catalog_only = sum(1 for item in items if not item.is_current_market)
    families = group_by_family(items)
    print(
        f"[{path.name}] {len(items)} frames in {len(families)} model families "
        f"({len(items) - catalog_only} current-market, {catalog_only} catalog-only)"
    )
    if unmeasurable:
        print(f"[{path.name}] skipped rows without stack/reach/ETT: {unmeasurable}")

    inserted = 0
    skipped = 0
    pruned = 0
    backfilled = 0
    errors: list[str] = []
    async with AsyncSessionLocal() as db:
        for family in families:
            result = await import_frames_from_json(db, family)
            inserted += result.inserted
            skipped += result.skipped_duplicates
            errors.extend(result.errors)
        # Only a fully valid file may retire rows: a rejected dump must leave the
        # existing catalog untouched instead of silently deleting frames.
        if not errors:
            pruned = await prune_obsolete_rows(db, items)
            backfilled = await backfill_contour_columns(db, items)

    if errors:
        print(f"[{path.name}] sanity check rejected {len(errors)} frame(s):")
        for error in errors:
            print(f"  - {error}")
        print(f"[{path.name}] imported before the rejection: {inserted}")
        return None

    print(f"[{path.name}] imported: {inserted}")
    print(
        f"[{path.name}] skipped (brand/model/size/year already in DB): "
        f"{skipped}"
    )
    if pruned:
        print(f"[{path.name}] pruned obsolete size labels: {pruned}")
    if backfilled:
        print(f"[{path.name}] backfilled schema v2.0 contour fields: {backfilled}")
    return items


async def main(arguments: list[str]) -> int:
    """Import every requested seed file; exit code 1 if any of them failed."""
    seeds = resolve_seed_paths(arguments)
    if not seeds:
        print(f"No seed files found in {SEEDS_DIR}")
        return 1

    ok = True
    catalog: list[FrameImportItem] = []
    for path in seeds:
        imported = await import_seed_file(path)
        ok = imported is not None and ok
        catalog.extend(imported or [])
    # Brand-level sweep runs once over the whole run: an explicit single-file
    # import stays authoritative for that brand, while a full bootstrap compares
    # every dated seed row with the union of all files.
    if ok:
        async with AsyncSessionLocal() as db:
            stale = await prune_stale_brand_rows(db, catalog)
        if stale:
            print(f"[brands] pruned stale seed rows: {stale}")
    await engine.dispose()
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main(sys.argv[1:])))
