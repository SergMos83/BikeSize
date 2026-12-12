"""Seed-catalog sync helpers: family/brand pruning and v2.0 contour backfill.

Kept separate from ``scripts/load_seeds.py`` so both files stay small: the loader
owns parsing / importing, this module owns the destructive sync with the seed
catalogue.
"""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.geometry.models import FrameGeometry
from app.modules.geometry.schemas import FrameImportItem

# Every seed row is stored with ``author_telegram_id=0`` (built-ins and admin
# imports use the same id), while crowdsourced rows always carry the real
# Telegram id — that is the discriminator both cleanups rely on.
SEED_AUTHOR_ID = 0
#: Schema v2.0 contour fields backfilled into rows imported by an older release.
CONTOUR_FIELDS = (
    "seat_tube_mm",
    "head_tube_mm",
    "chainstay_mm",
    "bb_drop_mm",
    "fork_rake_mm",
    "front_center_mm",
    "trail_mm",
)

FrameKey = tuple[str, str, str, int | None]


def frame_key(brand: str, model: str, size_label: str, model_year: int | None) -> FrameKey:
    """Normalized ``(brand, model, size_label, model_year)`` dedupe key."""
    return (brand.strip().lower(), model.strip().lower(), size_label.strip(), model_year)


def _exact_key(row: FrameGeometry) -> FrameKey:
    """Key with the stored casing, used to prefer the current seed spelling."""
    return (row.brand.strip(), row.model.strip(), row.size_label.strip(), row.model_year)


def seed_keys(items: list[FrameImportItem]) -> set[FrameKey]:
    """Every ``(brand, model, size_label, model_year)`` key present in the seeds."""
    return {
        frame_key(item.brand, item.model, item.size_label, item.model_year)
        for item in items
    }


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
    """Delete seed-owned rows whose ``size_label`` left its seeded family.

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


async def prune_stale_brand_rows(db: AsyncSession, items: list[FrameImportItem]) -> int:
    """Drop seed-owned rows of a seeded brand that left the catalogue entirely.

    A brand re-parsed into a v2 dump may no longer list a model / year that an
    older dump shipped, and the ``(brand, model, size_label, model_year)``
    upsert would silently keep those stale rows. After a fully valid seed run
    every dated row (``model_year`` set) owned by the seeds is compared with the
    catalogue and deleted when its key is gone; a case-only duplicate of a live
    key (legacy ``Coffee Ride`` vs new ``COFFEE RIDE``) keeps the seed spelling.
    Untouched: crowdsourced frames (real Telegram id), brands absent from the
    seeds and ``model_year IS NULL`` built-in rows.
    """
    keys = seed_keys(items)
    brands = {item.brand.strip() for item in items}
    if not brands:
        return 0
    stmt = (
        select(FrameGeometry)
        .where(FrameGeometry.author_telegram_id == SEED_AUTHOR_ID)
        .where(FrameGeometry.brand.in_(brands))
        .where(FrameGeometry.model_year.is_not(None))
    )
    rows = list((await db.scalars(stmt)).all())
    exact = {
        (item.brand.strip(), item.model.strip(), item.size_label.strip(), item.model_year)
        for item in items
    }
    kept: dict[FrameKey, FrameGeometry] = {}
    doomed: list[FrameGeometry] = []
    for row in rows:
        key = frame_key(row.brand, row.model, row.size_label, row.model_year)
        if key not in keys:
            doomed.append(row)
            continue
        current = kept.get(key)
        if current is None:
            kept[key] = row
            continue
        # Historical dumps may spell the same model in a different case
        # (``COFFEE RIDE CF10`` vs ``Coffee Ride CF10``): the importer dedupes on
        # the exact model string, so one duplicate survived. Keep the row that
        # matches the seed spelling and retire the legacy copy.
        current_exact = _exact_key(current) in exact
        row_exact = _exact_key(row) in exact
        if row_exact and not current_exact:
            doomed.append(current)
            kept[key] = row
        else:
            doomed.append(row)
    for row in doomed:
        await db.delete(row)
    deleted = len(doomed)
    if deleted:
        await db.commit()
    return deleted


async def backfill_contour_columns(db: AsyncSession, items: list[FrameImportItem]) -> int:
    """Fill the schema v2.0 contour columns of rows imported earlier as 16-field.

    A re-run of a v2 dump hits the ``(brand, model, size_label, model_year)``
    dedupe key and inserts nothing, so the new columns are backfilled in place.
    Only non-null seed values are copied: a legacy row keeps ``NULL`` where the
    dump has no measurement, so both payload shapes stay valid.
    """
    updated = 0
    for item in items:
        values = {n: getattr(item, n) for n in CONTOUR_FIELDS if getattr(item, n) is not None}
        if not values:
            continue
        year_filter = (
            FrameGeometry.model_year.is_(None)
            if item.model_year is None
            else FrameGeometry.model_year == item.model_year
        )
        stmt = select(FrameGeometry).where(
            FrameGeometry.brand == item.brand,
            FrameGeometry.model == item.model,
            FrameGeometry.size_label == item.size_label,
            year_filter,
        )
        row = (await db.scalars(stmt)).first()
        if row is None or all(getattr(row, n) == v for n, v in values.items()):
            continue
        for name, value in values.items():
            setattr(row, name, value)
        updated += 1
    if updated:
        await db.commit()
    return updated
