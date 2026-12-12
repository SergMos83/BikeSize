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

# --- Seat Tube Angle (STA) effective-reach compensation ------------------------
# A classic 73.5 deg seat tube is the baseline. Steeper modern gravel / MTB seat
# tubes (75-77 deg) rotate the rider's pelvis forward over the BB, so the same
# cockpit needs a longer Reach. Mirrors `staReachOffsetMm()` in
# `frontend/src/modules/geometry/math/fitStandards.ts` -- keep both in sync.
STA_BASELINE_DEG = 73.5
STA_REACH_FACTOR = 1.5
STA_OFFSET_MIN_MM = -5.0
STA_OFFSET_MAX_MM = 8.0


def sta_reach_offset_mm(sta_deg: float | None) -> float:
    """Return the STA reach offset (mm), clamped to ``[-5, +8]``."""
    if sta_deg is None:
        return 0.0
    raw = (sta_deg - STA_BASELINE_DEG) * STA_REACH_FACTOR
    return max(STA_OFFSET_MIN_MM, min(STA_OFFSET_MAX_MM, raw))


def effective_target_reach_mm(target_reach_mm: int, sta_deg: float | None) -> float:
    """Rider target Reach adjusted for the candidate frame's seat tube angle."""
    return target_reach_mm + sta_reach_offset_mm(sta_deg)


def _score_frame(row: FrameGeometry, req: MatchRequest) -> tuple[int, int, int]:
    """Return ``(stack_diff, reach_diff, manhattan_distance)`` for one frame.

    ``reach_diff`` is measured against the STA-adjusted target, so a steep-STA
    frame is not penalised for the extra Reach its geometry naturally carries.
    """
    stack_diff = row.stack_mm - req.target_stack_mm
    target_reach = effective_target_reach_mm(req.target_reach_mm, row.sta_deg)
    reach_diff = round(row.reach_mm - target_reach)
    return stack_diff, reach_diff, abs(stack_diff) + abs(reach_diff)


def _badges(
    row: FrameGeometry, req: MatchRequest, distance: int, stack_diff: int, reach_diff: int
) -> list[str]:
    """Build the Russian expert badge list for a single candidate frame."""
    badges: list[str] = []
    if distance <= PERFECT_FIT_MM:
        badges.append("Идеальное попадание")
    # Frame-centric wording, mirroring `comparator.describeMarketing`.
    if row.claimed_max_height_cm and req.height_cm > row.claimed_max_height_cm:
        badges.append("Рама большемерит")
    if row.claimed_min_height_cm and req.height_cm < row.claimed_min_height_cm:
        badges.append("Рама маломерит")
    if reach_diff >= 8:
        badges.append("Длинная спортивная посадка")
    if stack_diff >= 10 and reach_diff <= -5:
        badges.append("Комфортный эндуранс")
    return badges


def _to_dto(
    row: FrameGeometry, req: MatchRequest, stack_diff: int, reach_diff: int, distance: int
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
    return func.abs(FrameGeometry.stack_mm - req.target_stack_mm) + func.abs(FrameGeometry.reach_mm - req.target_reach_mm)


def _approved_query(req: MatchRequest, *, current_market_only: bool = True):
    """Base query: requested discipline + approved frames (archive filter optional)."""
    stmt = select(FrameGeometry).where(
        FrameGeometry.discipline == req.discipline.value,
        FrameGeometry.moderation_status == "approved",
    )
    if current_market_only:
        stmt = stmt.where(FrameGeometry.is_current_market.is_(True))
    return stmt


async def _find_candidates(
    db: AsyncSession, req: MatchRequest
) -> list[tuple[FrameGeometry, int, int, int]]:
    """Return up to ``MAX_MATCHES`` STA-adjusted candidates ordered by distance."""
    stmt = _approved_query(req).where(
        FrameGeometry.is_dream_benchmark.is_(False),
        func.abs(FrameGeometry.stack_mm - req.target_stack_mm) <= TOLERANCE_MM,
        # The STA offset only lengthens the effective target (<= +8 mm), so the
        # SQL pre-window is widened and the exact check runs per row below.
        func.abs(FrameGeometry.reach_mm - req.target_reach_mm)
        <= (TOLERANCE_MM + int(STA_OFFSET_MAX_MM)),
    )
    scored: list[tuple[FrameGeometry, int, int, int]] = []
    for row in (await db.scalars(stmt)).all():
        stack_diff, reach_diff, distance = _score_frame(row, req)
        if abs(reach_diff) > TOLERANCE_MM:
            continue
        scored.append((row, stack_diff, reach_diff, distance))
    scored.sort(key=lambda item: item[3])
    return scored[:MAX_MATCHES]


async def _find_dream_benchmark(db: AsyncSession, req: MatchRequest) -> FrameBenchmarkDTO | None:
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
        _to_dto(row, req, stack_diff, reach_diff, distance)
        for row, stack_diff, reach_diff, distance in candidates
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
