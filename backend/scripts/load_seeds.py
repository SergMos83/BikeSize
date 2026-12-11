"""Load frame catalogs from ``seeds/*.json`` into the database.

Usage (from ``backend/``):
    .venv\\Scripts\\python.exe scripts\\load_seeds.py
    .venv\\Scripts\\python.exe scripts\\load_seeds.py outleap_2026.json
    .venv\\Scripts\\python.exe scripts\\load_seeds.py shulz_2026.json outleap_2026.json

With no arguments every ``seeds/*.json`` file is imported. Each file must hold a
JSON array of frame rows accepted by ``FrameImportItem``. Rows go through the
standard import pipeline (geometric sanity gate + ``(brand, model, size_label,
model_year)`` dedupe) and are stored pre-approved (``moderation_status='approved'``)
because the payloads are trusted admin catalog dumps. After a fully valid import
the family is synced with the seed file: seed-owned rows whose ``size_label`` is
no longer listed (a renamed label from the ``v1.1`` cleanup) are deleted, so a
re-run never keeps both the old and the new label. The market flag is derived per
row: single-size ``One Size`` frames are catalog-only (``is_current_market=False``
— visible in Catalog and Compare, never in Body Fit), every other row keeps the
``is_current_market`` value declared in the JSON.
"""

from __future__ import annotations

import asyncio
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import select  # noqa: E402
from sqlalchemy.ext.asyncio import AsyncSession  # noqa: E402

from app.db.session import AsyncSessionLocal, engine  # noqa: E402
from app.modules.geometry.models import FrameGeometry  # noqa: E402
from app.modules.geometry.schemas import FrameImportItem  # noqa: E402
from app.modules.geometry.services.importer import import_frames_from_json  # noqa: E402

SEEDS_DIR = Path(__file__).resolve().parents[1] / "seeds"
ONE_SIZE_LABEL = "one size"
# Every seed row is stored with ``author_telegram_id=0`` (built-ins and admin
# imports use the same id), while crowdsourced rows always carry the real
# Telegram id — that is the discriminator the cleanup below relies on.
SEED_AUTHOR_ID = 0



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


def seed_family_labels(
    items: list[FrameImportItem],
) -> dict[tuple[str, str, int | None], set[str]]:
    """Map every ``(brand, model, model_year)`` family to its seed size labels."""
    families: dict[tuple[str, str, int | None], set[str]] = {}
    for item in items:
        key = (item.brand.strip(), item.model.strip(), item.model_year)
        families.setdefault(key, set()).add(item.size_label.strip())
    return families


async def prune_obsolete_rows(db: AsyncSession, items: list[FrameImportItem]) -> int:
    """Delete seed-owned rows whose ``size_label`` left the catalogue.

    Renaming a label (``"M (500)"`` → ``"M"``, ``'18"(29)'`` → ``'29 18"'``) is not
    a new frame, but the key-based upsert would keep the old row and the catalog
    would grow past ``EXPECTED_CATALOG_SIZE``. Cleanup is limited to rows the
    seeds own (``author_telegram_id == 0``) inside families present in the seed
    file, so admin-approved crowdsourced frames (real Telegram id) are untouched.
    """
    deleted = 0
    for (brand, model, model_year), labels in seed_family_labels(items).items():
        year_filter = (
            FrameGeometry.model_year.is_(None)
            if model_year is None
            else FrameGeometry.model_year == model_year
        )
        stmt = (
            select(FrameGeometry)
            .where(FrameGeometry.brand == brand)
            .where(FrameGeometry.model == model)
            .where(year_filter)
            .where(FrameGeometry.author_telegram_id == SEED_AUTHOR_ID)
            .where(FrameGeometry.size_label.notin_(labels))
        )
        for row in (await db.scalars(stmt)).all():
            await db.delete(row)
            deleted += 1
    if deleted:
        await db.commit()
    return deleted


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
    pruned = 0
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
    if pruned:
        print(f"[{path.name}] pruned obsolete size labels: {pruned}")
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
