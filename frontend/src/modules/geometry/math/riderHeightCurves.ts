/**
 * Calibration curves for the geometry → rider-height estimator.
 *
 * Every coefficient was fitted (least absolute deviations) against the
 * manufacturer `claimed_min/max_height_cm` grids of the seed catalogue in
 * `backend/seeds/*.json` (1,757 measurable frames after the 2026 Specialized /
 * Canyon / TRU import), one curve per discipline. The regression suite
 * (`math/__tests__/riderHeightRegression.test.ts`) locks the mean absolute error
 * of the estimated window centre: road ≈ 2.9 cm, gravel ≈ 3.1 cm, MTB ≈ 3.5 cm,
 * city ≈ 3.1 cm.
 *
 * Anchors:
 * - road — effective top tube (the race-fit height driver); the old `0.84`
 *   slope compressed/exploded the XS–XL ladders, `0.37` tracks reach 1:1.
 * - gravel / endurance — positive stack + seat-tube anchor, so a tall-stack
 *   Defy / Revolt is no longer punished for its head tube.
 * - MTB — reach + seat tube, damped for modern progressive geometry
 *   (`reach / stack > 0.72`, e.g. Merida Big.Nine CF3/CF5) while classic
 *   ladders (`Big.Nine TFS`) stay untouched.
 * - city — ETT + seat tube; the steep Roam / Escape ladders keep their spread.
 */

/** Road: height from the effective top tube alone (no stack punishment). */
export const ROAD_CURVE = {
  ettSlope: 0.37,
  ettOffset: -28,
  halfWidthCm: 3.5,
} as const;

/** Gravel / endurance: tall stack and seat tube are positive anchors. */
export const GRAVEL_CURVE = {
  stackSlope: 0.17,
  seatSlope: 0.08,
  base: 35.25,
  halfWidthCm: 3.5,
} as const;

/** MTB: reach + seat tube with a progressive-geometry damping term. */
export const MTB_CURVE = {
  reachSlope: 0.07,
  seatSlope: 0.11,
  base: 95.15,
  /** Penalty per 100 ratio points above `PROGRESSIVE_REACH_STACK`. */
  progressiveSlope: -0.3,
  halfWidthCm: 5,
} as const;

/** City / hybrid: ETT + seat tube keeps the Roam / Escape ladders spread. */
export const CITY_CURVE = {
  ettSlope: 0.175,
  seatSlope: 0.115,
  base: 17.45,
  halfWidthCm: 4,
} as const;

/** Modern long-reach MTB cockpits sit above this reach-to-stack ratio. */
export const PROGRESSIVE_REACH_STACK = 0.72;
/** Ratio excess is scaled to "100 points" before the progressive slope. */
export const PROGRESSIVE_SCALE = 100;

/** ETT guardrail: a very short top tube must never recommend a tall rider. */
export const ETT_GUARDRAIL = {
  ettMm: 530,
  maxCm: 178,
  cmPerMm: 0.35,
} as const;

/** Reach-only fallback for road / gravel rows without ETT or seat tube. */
export const FALLBACK_REACH = { slope: 0.8, offset: -141 } as const;

/** Flat-bar city fallback (legacy curve) when the seat tube is unpublished. */
export const CITY_FALLBACK = {
  reachSlope: 0.55,
  reachOffset: -50,
  ettSlope: 0.5,
  ettOffset: -125,
  reachWeight: 0.7,
  ettWeight: 0.3,
} as const;

/** Classic MTB fallback (reach + downward stack sanity) without a seat tube. */
export const MTB_FALLBACK = {
  reachSlope: 0.3,
  offset: 41,
  stackBaselineStr: 1.3,
  stackPenaltyPerRatio: 40,
  maxPenalty: 3,
} as const;
