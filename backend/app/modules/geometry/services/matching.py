"""Bike matching service: nearest Stack/Reach search plus fit analytics logging."""

from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.geometry.models import FitAnalyticsLog, FrameGeometry
from app.modules.geometry.schemas import (
    FrameBenchmarkDTO,
    MatchedBikeDTO,
    MatchRequest,
    MatchResponse,
)

TOLERANCE_MM = 18  # candidate window around the rider's target Stack/Reach
MAX_MATCHES = 5
MIN_FIT_SCORE = 60
PERFECT_FIT_MM = 6

# The DB stores no price tier yet, so benchmarks are surfaced with a fixed one.
DREAM_PRICE_TIER = "premium"


def _badges(
    row: FrameGeometry,
    req: MatchRequest,
    distance: int,
    stack_diff: int,
    reach_diff: int,
) -> list[str]:
    """Build the Russian expert badge list for a single candidate frame."""
    badges: list[str] = []
    if distance <= PERFECT_FIT_MM:
        badges.append("Идеальное попадание")
    if row.claimed_max_height_cm and req.height_cm > row.claimed_max_height_cm:
        badges.append("Бренд маломерит")
    if row.claimed_min_height_cm and req.height_cm < row.claimed_min_height_cm:
        badges.append("Бренд большемерит")
    if reach_diff >= 8:
        badges.append("Длинная спортивная посадка")
    if stack_diff >= 10 and reach_diff <= -5:
        badges.append("Комфортный эндуранс")
    return badges


def _to_dto(
    row: FrameGeometry,
    req: MatchRequest,
    stack_diff: int,
    reach_diff: int,
    distance: int,
) -> MatchedBikeDTO:
    """Map an ORM frame row to a scored ``MatchedBikeDTO``."""
    return MatchedBikeDTO(
        id=row.id,
        brand=row.brand,
        model=row.model,
        size_label=row.size_label,
        stack_mm=row.stack_mm,
        reach_mm=row.reach_mm,
        ett_mm=row.ett_mm,
        stack_diff_mm=stack_diff,
        reach_diff_mm=reach_diff,
        fit_score=max(MIN_FIT_SCORE, 100 - distance * 2),
        badges=_badges(row, req, distance, stack_diff, reach_diff),
    )


def _abs_distance(req: MatchRequest):
    """SQL expression: |ΔStack| + |ΔReach| for the current rider targets."""
    return func.abs(FrameGeometry.stack_mm - req.target_stack_mm) + func.abs(
        FrameGeometry.reach_mm - req.target_reach_mm
    )


def _approved_query(req: MatchRequest, *, current_market_only: bool = True):
    """Base query: requested discipline + approved frames.

    ``current_market_only`` drops archive / secondary-market frames. Dream Bike
    benchmark lookups pass ``False`` so classic reference frames keep working.
    """
    stmt = select(FrameGeometry).where(
        FrameGeometry.discipline == req.discipline.value,
        FrameGeometry.moderation_status == "approved",
    )
    if current_market_only:
        stmt = stmt.where(FrameGeometry.is_current_market.is_(True))
    return stmt


async def _find_candidates(
    db: AsyncSession, req: MatchRequest
) -> list[tuple[FrameGeometry, int]]:
    """Return up to ``MAX_MATCHES`` scored candidates ordered by distance."""
    stmt = _approved_query(req).where(
        FrameGeometry.is_dream_benchmark.is_(False),
        func.abs(FrameGeometry.stack_mm - req.target_stack_mm) <= TOLERANCE_MM,
        func.abs(FrameGeometry.reach_mm - req.target_reach_mm) <= TOLERANCE_MM,
    )
    rows = (await db.scalars(stmt)).all()
    scored = [
        (
            row,
            abs(row.stack_mm - req.target_stack_mm) + abs(row.reach_mm - req.target_reach_mm),
        )
        for row in rows
    ]
    scored.sort(key=lambda item: item[1])
    return scored[:MAX_MATCHES]


async def _find_dream_benchmark(
    db: AsyncSession, req: MatchRequest
) -> FrameBenchmarkDTO | None:
    """Pick the Dream Bike benchmark whose geometry is closest to the targets."""
    stmt = (
        _approved_query(req, current_market_only=False)
        .where(FrameGeometry.is_dream_benchmark.is_(True))
        .order_by(_abs_distance(req))
        .limit(1)
    )
    row = (await db.scalars(stmt)).first()
    if row is None:
        return None
    return FrameBenchmarkDTO(
        brand=row.brand,
        model=row.model,
        size_label=row.size_label,
        stack_mm=row.stack_mm,
        reach_mm=row.reach_mm,
        price_tier=DREAM_PRICE_TIER,
    )


async def find_matching_bikes(db: AsyncSession, req: MatchRequest) -> MatchResponse:
    """Rank approved frames for the rider and log the anonymized fit request."""
    candidates = await _find_candidates(db, req)
    matches = [
        _to_dto(
            row,
            req,
            row.stack_mm - req.target_stack_mm,
            row.reach_mm - req.target_reach_mm,
            distance,
        )
        for row, distance in candidates
    ]
    dream_bike = await _find_dream_benchmark(db, req)

    db.add(
        FitAnalyticsLog(
            discipline=req.discipline.value,
            height_cm=req.height_cm,
            inseam_cm=req.inseam_cm,
            target_stack_mm=req.target_stack_mm,
            target_reach_mm=req.target_reach_mm,
            matches_found=len(matches),
            is_anomaly=req.is_anomaly,
        )
    )
    await db.commit()

    return MatchResponse(matches=matches, dream_bike=dream_bike)
