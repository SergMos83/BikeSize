"""Seed the database with popular RF/Chinese frames and Dream Bike benchmarks."""

from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.geometry.models import FrameGeometry
from app.modules.geometry.services.sanity_check import validate_geometry_sanity


def _frame(
    brand: str,
    model: str,
    discipline: str,
    size_label: str,
    *,
    stack: int,
    reach: int,
    ett: int,
    lo: int,
    hi: int,
    sta: float | None = None,
    hta: float | None = None,
    dream: bool = False,
) -> dict:
    """Build a FrameGeometry payload pre-filled with seed defaults."""
    return {
        "brand": brand,
        "model": model,
        "discipline": discipline,
        "size_label": size_label,
        "stack_mm": stack,
        "reach_mm": reach,
        "ett_mm": ett,
        "claimed_min_height_cm": lo,
        "claimed_max_height_cm": hi,
        "sta_deg": sta,
        "hta_deg": hta,
        "is_dream_benchmark": dream,
        "moderation_status": "approved",
        "author_telegram_id": 0,
    }


# 17 real frames: 6 gravel, 6 road, 5 MTB (3 of them Dream Bike benchmarks).
# Tsunami SNM100 is not seeded here: it is a road/track frameset imported from
# ``backend/seeds/tsunami.json`` (see ``scripts/load_seeds.py``).
INITIAL_FRAMES: list[dict] = [
    # --- Gravel ---
    _frame("Shulz", "Wanderer", "gravel", "S",
           stack=555, reach=374, ett=540, lo=162, hi=173, sta=73.5, hta=71.0),
    _frame("Shulz", "Wanderer", "gravel", "M",
           stack=575, reach=382, ett=555, lo=172, hi=183, sta=73.5, hta=71.0),
    _frame("Shulz", "Wanderer", "gravel", "L",
           stack=598, reach=394, ett=575, lo=182, hi=194, sta=73.0, hta=71.5),
    _frame("Outleap", "Rudeway CRB", "gravel", "M",
           stack=568, reach=378, ett=550, lo=170, hi=180),
    _frame("Outleap", "Rudeway CRB", "gravel", "L",
           stack=590, reach=388, ett=568, lo=179, hi=190),
    _frame("Cervélo", "Áspero-5", "gravel", "56", dream=True,
           stack=580, reach=382, ett=560, lo=175, hi=185, sta=73.0, hta=72.0),
    # --- Road ---
    _frame("Twitter", "Stealth Pro", "road", "48",
           stack=505, reach=368, ett=520, lo=160, hi=170),
    _frame("Twitter", "Stealth Pro", "road", "52",
           stack=535, reach=380, ett=540, lo=170, hi=179),
    _frame("Twitter", "Stealth Pro", "road", "54",
           stack=552, reach=387, ett=555, lo=177, hi=185),
    _frame("Format", "2222", "road", "54",
           stack=558, reach=382, ett=550, lo=174, hi=183),
    _frame("Format", "2222", "road", "58",
           stack=588, reach=396, ett=575, lo=184, hi=194),
    _frame("Pinarello", "Dogma F", "road", "54", dream=True,
           stack=550, reach=386, ett=550, lo=174, hi=183, sta=73.5, hta=72.8),
    # --- MTB ---
    _frame("Hagen", "5.10", "mtb", "M",
           stack=610, reach=445, ett=605, lo=170, hi=180, sta=74.5, hta=68.5),
    _frame("Hagen", "5.10", "mtb", "L",
           stack=625, reach=468, ett=630, lo=179, hi=190, sta=74.5, hta=68.5),
    _frame("Format", "1212", "mtb", "M",
           stack=612, reach=440, ett=600, lo=168, hi=178),
    _frame("Format", "1212", "mtb", "L",
           stack=628, reach=462, ett=625, lo=178, hi=188),
    _frame("Yeti", "ARC", "mtb", "M", dream=True,
           stack=612, reach=452, ett=612, lo=170, hi=181, sta=76.0, hta=67.0),
]


async def seed_initial_frames(db: AsyncSession) -> int:
    """Insert the initial frame catalog once and return the inserted row count."""
    existing = await db.scalar(select(func.count(FrameGeometry.id)))
    if existing:
        return 0

    is_valid, errors = validate_geometry_sanity(INITIAL_FRAMES)
    if not is_valid:
        raise ValueError("Initial frame seed rejected: " + "; ".join(errors))

    db.add_all([FrameGeometry(**payload) for payload in INITIAL_FRAMES])
    await db.commit()
    return len(INITIAL_FRAMES)
