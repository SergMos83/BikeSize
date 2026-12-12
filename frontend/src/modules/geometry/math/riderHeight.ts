/**
 * Geometry → recommended rider height (cm).
 *
 * Shared by the «Примерить на себя» diagnostics (`comparator.explainFrame`) and
 * the «Под мой рост» catalog chip (`frameIndex.filterFamilies`), so both always
 * agree on which rider a frame was designed for.
 *
 * Every discipline uses a dedicated calibration curve from `riderHeightCurves.ts`:
 * - road — effective top tube (`0.37 × ETT − 28`), no downward stack penalty,
 *   so TCR / Defy XS–XL ladders keep their real spread.
 * - gravel / endurance — positive stack + seat-tube anchor, so tall-stack
 *   frames are no longer underestimated by 8–12 cm.
 * - MTB — reach + seat tube, damped for progressive long-reach frames.
 * - city — ETT + seat tube, keeping the steep Roam / Escape ladders intact.
 *
 * When a frame does not publish the anchor dimension, the estimator falls back
 * to the legacy reach-only curves (never throws, never returns `NaN`).
 */
import type { Discipline } from '../types/geometry.types';
import {
  CITY_CURVE,
  CITY_FALLBACK,
  ETT_GUARDRAIL,
  FALLBACK_REACH,
  GRAVEL_CURVE,
  MTB_CURVE,
  MTB_FALLBACK,
  PROGRESSIVE_REACH_STACK,
  PROGRESSIVE_SCALE,
  ROAD_CURVE,
} from './riderHeightCurves';

export interface GeometryHeightInput {
  discipline: Discipline;
  stackMm: number;
  reachMm: number;
  /** Effective top tube (mm); optional — improves the cockpit estimate. */
  ettMm?: number | null;
  /** Schema v2.0 seat tube (mm); the classic height-sizing anchor. */
  seatTubeLengthMm?: number | null;
}

export interface RiderHeightRange {
  minCm: number;
  maxCm: number;
}

const HALF_WIDTH_CM: Record<Discipline, number> = {
  road: ROAD_CURVE.halfWidthCm,
  gravel: GRAVEL_CURVE.halfWidthCm,
  mtb: MTB_CURVE.halfWidthCm,
  city: CITY_CURVE.halfWidthCm,
};

function hasValue(value?: number | null): value is number {
  return value != null && Number.isFinite(value) && value > 0;
}

function fallbackReach(reachMm: number): number {
  return FALLBACK_REACH.slope * reachMm + FALLBACK_REACH.offset;
}

/** Modern long-reach MTB cockpit: damp the height implied by raw reach. */
function mtbProgressivePenalty(reachMm: number, stackMm: number): number {
  const ratio = reachMm / stackMm;
  if (!Number.isFinite(ratio) || ratio <= PROGRESSIVE_REACH_STACK) return 0;
  return (
    MTB_CURVE.progressiveSlope * (ratio - PROGRESSIVE_REACH_STACK) * PROGRESSIVE_SCALE
  );
}

function mtbCenter(reachMm: number, stackMm: number, seatMm: number): number {
  return (
    MTB_CURVE.reachSlope * reachMm +
    MTB_CURVE.seatSlope * seatMm +
    MTB_CURVE.base +
    mtbProgressivePenalty(reachMm, stackMm)
  );
}

/** Legacy MTB fallback: reach curve with a downward-only stack sanity check. */
function mtbFallback(reachMm: number, stackMm: number): number {
  const excess = stackMm / reachMm - MTB_FALLBACK.stackBaselineStr;
  const penalty =
    Number.isFinite(excess) && excess > 0
      ? Math.min(MTB_FALLBACK.maxPenalty, excess * MTB_FALLBACK.stackPenaltyPerRatio)
      : 0;
  return MTB_FALLBACK.reachSlope * reachMm + MTB_FALLBACK.offset - penalty;
}

function cityFallback(reachMm: number, ettMm?: number | null): number {
  const reachEstimate =
    CITY_FALLBACK.reachSlope * reachMm + CITY_FALLBACK.reachOffset;
  if (!hasValue(ettMm)) return reachEstimate;
  const ettEstimate = CITY_FALLBACK.ettSlope * ettMm + CITY_FALLBACK.ettOffset;
  return (
    CITY_FALLBACK.reachWeight * reachEstimate + CITY_FALLBACK.ettWeight * ettEstimate
  );
}

/** Calibrated rider-height centre (cm) for one frame size. */
function cockpitCenterCm(input: GeometryHeightInput): number {
  const { discipline, stackMm, reachMm } = input;
  const ett = input.ettMm;
  const seat = input.seatTubeLengthMm;

  switch (discipline) {
    case 'road':
      return hasValue(ett) ? ROAD_CURVE.ettSlope * ett + ROAD_CURVE.ettOffset : fallbackReach(reachMm);
    case 'gravel':
      return hasValue(ett) && hasValue(seat)
        ? GRAVEL_CURVE.stackSlope * stackMm + GRAVEL_CURVE.seatSlope * seat + GRAVEL_CURVE.base
        : fallbackReach(reachMm);
    case 'mtb':
      return hasValue(seat) ? mtbCenter(reachMm, stackMm, seat) : mtbFallback(reachMm, stackMm);
    case 'city':
      return hasValue(ett) && hasValue(seat)
        ? CITY_CURVE.ettSlope * ett + CITY_CURVE.seatSlope * seat + CITY_CURVE.base
        : cityFallback(reachMm, ett);
  }
}

/** Upper bound (cm) implied by the ETT guardrail, `null` when it does not apply. */
export function ettGuardrailMaxCm(ettMm?: number | null): number | null {
  const { ettMm: guardMm, maxCm, cmPerMm } = ETT_GUARDRAIL;
  if (!hasValue(ettMm) || ettMm > guardMm) return null;
  return maxCm - (guardMm - ettMm) * cmPerMm;
}

/** Recommended rider height window for one frame size. */
export function estimateRiderHeight(input: GeometryHeightInput): RiderHeightRange {
  const center = cockpitCenterCm(input);
  const half = HALF_WIDTH_CM[input.discipline];
  let minCm = Math.round(center - half);
  let maxCm = Math.round(center + half);

  if (input.discipline !== 'mtb') {
    const cap = ettGuardrailMaxCm(input.ettMm);
    if (cap !== null && maxCm > cap) {
      const span = maxCm - minCm;
      maxCm = Math.round(cap);
      minCm = maxCm - span;
    }
  }
  return { minCm, maxCm };
}

/** True when `heightCm` sits inside the recommended window (with a tolerance). */
export function heightFitsRange(
  range: RiderHeightRange,
  heightCm: number,
  toleranceCm = 2,
): boolean {
  return heightCm >= range.minCm - toleranceCm && heightCm <= range.maxCm + toleranceCm;
}
