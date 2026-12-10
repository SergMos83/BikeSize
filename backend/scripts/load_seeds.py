"""Load frame catalogs from ``seeds/*.json`` into the database.

Usage (from ``backend/``):
    .venv\\Scripts\\python.exe scripts\\load_seeds.py
    .venv\\Scripts\\python.exe scripts\\load_seeds.py outleap_2026.json
    .venv\\Scripts\\python.exe scripts\\load_seeds.py shulz_2026.json outleap_2026.json

With no arguments every ``seeds/*.json`` file is imported. Each file must hold a
JSON array of frame rows accepted by ``FrameImportItem``. Rows go through the
standard import pipeline (geometric sanity gate + dedupe) and are stored
pre-approved (``moderation_status='approved'``) because the payloads are trusted
admin catalog dumps. The market flag is derived per row: single-size ``One Size``
frames are catalog-only (``is_current_market=False`` — visible in Catalog and
Compare, never in Body Fit), every other row keeps the ``is_current_market``
value declared in the JSON.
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

SEEDS_DIR = Path(__file__).resolve().parents[1] / "seeds"
ONE_SIZE_LABEL = "one size"


def is_catalog_only(size_label: str) -> bool:
    """Return ``True`` for single-size ``One Size`` frames (Catalog only)."""
    return size_label.strip().lower() == ONE_SIZE_LABEL


def load_seed_items(path: Path) -> list[FrameImportItem]:
    """Parse one seed file and force the market flag for ``One Size`` rows."""
    raw = json.loads(path.read_text(encoding="utf-8"))
    items: list[FrameImportItem] = []
    for entry in raw:
        if is_catalog_only(str(entry.get("size_label", ""))):
            entry = {**entry, "is_current_market": False}
        items.append(FrameImportItem.model_validate(entry))
    return items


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


async def import_seed_file(path: Path) -> bool:
    """Import one seed file and print its counters. Returns ``False`` on failure."""
    if not path.exists():
        print(f"[{path.name}] missing seed file: {path}")
        return False
    try:
        items = load_seed_items(path)
    except (json.JSONDecodeError, ValueError) as error:
        print(f"[{path.name}] invalid payload: {error}")
        return False

    catalog_only = sum(1 for item in items if not item.is_current_market)
    families = group_by_family(items)
    print(
        f"[{path.name}] {len(items)} frames in {len(families)} model families "
        f"({len(items) - catalog_only} current-market, {catalog_only} catalog-only)"
    )

    inserted = 0
    skipped = 0
    errors: list[str] = []
    async with AsyncSessionLocal() as db:
        for family in families:
            result = await import_frames_from_json(db, family)
            inserted += result.inserted
            skipped += result.skipped_duplicates
            errors.extend(result.errors)

    if errors:
        print(f"[{path.name}] sanity check rejected {len(errors)} frame(s):")
        for error in errors:
            print(f"  - {error}")
        print(f"[{path.name}] imported before the rejection: {inserted}")
        return False

    print(f"[{path.name}] imported: {inserted}")
    print(
        f"[{path.name}] skipped (brand/model/size/year already in DB): "
        f"{skipped}"
    )
    return True


async def main(arguments: list[str]) -> int:
    """Import every requested seed file; exit code 1 if any of them failed."""
    seeds = resolve_seed_paths(arguments)
    if not seeds:
        print(f"No seed files found in {SEEDS_DIR}")
        return 1

    ok = True
    for path in seeds:
        ok = await import_seed_file(path) and ok
    await engine.dispose()
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main(sys.argv[1:])))
