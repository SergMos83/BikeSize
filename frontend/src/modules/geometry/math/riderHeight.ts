/**
 * Multi-factor geometry → recommended rider height (cm).
 *
 * Shared by the «Примерить на себя» diagnostics (`comparator.explainFrame`) and
 * the «Под мой рост» catalog chip (`frameIndex.filterFamilies`), so both always
 * agree on which rider a frame was designed for.
 *
 * Reach is the primary cockpit-length driver (70 %); the effective top tube
 * refines the estimate (30 %). The stack is normalised against the discipline
 * stack-to-reach baseline, so a tall head tube can only lower the estimate and
 * never inflates the recommended rider height.
 */
import type { Discipline } from '../types/geometry.types';

export interface GeometryHeightInput {
  discipline: Discipline;
  stackMm: number;
  reachMm: number;
  /** Effective top tube (mm); optional — improves the cockpit estimate. */
  ettMm?: number | null;
}

export interface RiderHeightRange {
  minCm: number;
  maxCm: number;
}

/** Reach is the primary cockpit-length driver; ETT only refines it. */
const REACH_WEIGHT = 0.7;
const ETT_WEIGHT = 0.3;
/** Height (cm) predicted from reach alone on road / gravel frames. */
const REACH_SLOPE = 0.8;
const REACH_OFFSET = -141;
/** Height (cm) predicted from the effective top tube alone. */
const ETT_SLOPE = 0.84;
const ETT_OFFSET = -282.5;
/** MTB cockpits are far longer per rider cm — a separate reach curve. */
const MTB_REACH_SLOPE = 0.3;
const MTB_REACH_OFFSET = 41;
/** Flat-bar city / hybrid cockpits: long top tube, but no drop-bar stretch. */
const CITY_REACH_SLOPE = 0.55;
const CITY_REACH_OFFSET = -50;
const CITY_ETT_SLOPE = 0.5;
const CITY_ETT_OFFSET = -125;
const MTB_HALF_WIDTH = 5;
const CITY_HALF_WIDTH = 4;
const HALF_WIDTH = 3.5;

/** Endurance / gravel / MTB / flat-bar city stack-to-reach baselines. */
export const STACK_BASELINE_STR: Record<Discipline, number> = {
  road: 1.44,
  gravel: 1.5,
  mtb: 1.3,
  city: 1.5,
};
const STACK_PENALTY_CM_PER_RATIO = 40;
const MAX_STACK_PENALTY_CM = 3;

/** ETT guardrail: a short top tube can never recommend a tall rider. */
export const ETT_GUARDRAIL_MM = 555;
export const ETT_GUARDRAIL_MAX_CM = 174;
const ETT_GUARDRAIL_CM_PER_MM = 0.35;

function hasEtt(ett?: number | null): ett is number {
  return ett != null && Number.isFinite(ett) && ett > 0;
}

/**
 * Normalises the stack against the discipline baseline: only a taller-than-usual
 * head tube lowers the estimate, never raises it.
 */
function stackNormalization(input: GeometryHeightInput): number {
  const ratio = input.stackMm / input.reachMm;
  const excess = ratio - STACK_BASELINE_STR[input.discipline];
  if (!Number.isFinite(excess) || excess <= 0) return 0;
  return -Math.min(MAX_STACK_PENALTY_CM, excess * STACK_PENALTY_CM_PER_RATIO);
}

function cockpitCenterCm(input: GeometryHeightInput): number {
  const stackAdj = stackNormalization(input);
  if (input.discipline === 'mtb') {
    return MTB_REACH_SLOPE * input.reachMm + MTB_REACH_OFFSET + stackAdj;
  }
  if (input.discipline === 'city') {
    const reachEstimate = CITY_REACH_SLOPE * input.reachMm + CITY_REACH_OFFSET;
    if (!hasEtt(input.ettMm)) return reachEstimate + stackAdj;
    const ettEstimate = CITY_ETT_SLOPE * input.ettMm + CITY_ETT_OFFSET;
    return REACH_WEIGHT * reachEstimate + ETT_WEIGHT * ettEstimate + stackAdj;
  }
  const reachEstimate = REACH_SLOPE * input.reachMm + REACH_OFFSET;
  if (!hasEtt(input.ettMm)) return reachEstimate + stackAdj;
  const ettEstimate = ETT_SLOPE * input.ettMm + ETT_OFFSET;
  return REACH_WEIGHT * reachEstimate + ETT_WEIGHT * ettEstimate + stackAdj;
}

/** Upper bound (cm) implied by the ETT guardrail, `null` when it does not apply. */
export function ettGuardrailMaxCm(ettMm?: number | null): number | null {
  if (!hasEtt(ettMm) || ettMm > ETT_GUARDRAIL_MM) return null;
  return ETT_GUARDRAIL_MAX_CM - (ETT_GUARDRAIL_MM - ettMm) * ETT_GUARDRAIL_CM_PER_MM;
}

/** Recommended rider height window for one frame size. */
export function estimateRiderHeight(input: GeometryHeightInput): RiderHeightRange {
  const center = cockpitCenterCm(input);
  const half =
    input.discipline === 'mtb'
      ? MTB_HALF_WIDTH
      : input.discipline === 'city'
        ? CITY_HALF_WIDTH
        : HALF_WIDTH;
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
