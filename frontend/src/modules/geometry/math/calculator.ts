import type {
  FitCalculationResult,
  FitWarningCode,
  RiderProfile,
} from '../types/geometry.types';
import {
  INSEAM_CUTS,
  REACH_CURVES,
  REACH_CUTS,
  SADDLE_FACTORS,
  SIZE_LABELS,
  SPORT_SIZE_INDEX_BIAS,
  STACK_CURVES,
  pickCrankLength,
  postureDeltaMm,
  stemRangeMm,
} from './fitStandards';

/** Full fit output: public contract plus the derived saddle / stem targets. */
export type FitResult = FitCalculationResult & {
  saddleHeightMm: number;
  stemRangeMm: [number, number];
  /** Inseam the fit was computed with (measured, or the 0.46 × height estimate). */
  inseamCm: number;
};

/** Returns the size step for `val`; values above every cut-off land on the last step. */
const getStep = (val: number, cuts: number[]): number => {
  const i = cuts.findIndex((c) => val < c);
  return i === -1 ? cuts.length : i;
};

/** Pro-mode flexibility buckets → stack / reach correction (mm). */
const FLEX_DELTAS: Record<'low' | 'medium' | 'high', { s: number; r: number }> = {
  low: { s: 12, r: -8 },
  medium: { s: 0, r: 0 },
  high: { s: -12, r: 8 },
};

/**
 * Extreme body proportions that no stock frame can satisfy (Easter egg).
 *
 * A measured inseam above 55% or below 38% of the height, or an arm span that
 * differs from the height by more than 25 cm, flags the rider as a
 * «веломутант / Слендермен». Such profiles still get a real calculation, but the
 * backend marks their analytics rows with `is_anomaly = True` so B2B demand data
 * stays clean.
 */
export const ANOMALY_INSEAM_RATIO_HIGH = 0.55;
export const ANOMALY_INSEAM_RATIO_LOW = 0.38;
export const ANOMALY_APE_LIMIT_CM = 25;

/** Returns `true` when the measured profile is far outside human proportions. */
export function detectAnomaly(profile: RiderProfile): boolean {
  const measured = !profile.isInseamEstimated && profile.inseamCm > 0 && profile.heightCm > 0;
  const ratio = measured ? profile.inseamCm / profile.heightCm : 0;
  const inseamOutlier =
    measured && (ratio > ANOMALY_INSEAM_RATIO_HIGH || ratio < ANOMALY_INSEAM_RATIO_LOW);
  const apeOutlier =
    profile.armSpanCm !== undefined &&
    Math.abs(profile.armSpanCm - profile.heightCm) > ANOMALY_APE_LIMIT_CM;
  return inseamOutlier || apeOutlier;
}

/**
 * Computes the target fit for a rider profile.
 * Pure function: no I/O, no side effects.
 *
 * The calibration numbers (discipline curves, posture offsets, crank ladder and
 * the sizing grid) live in `fitStandards.ts`; this module only combines them.
 */
export function calculateRiderFit(profile: RiderProfile): FitResult {
  const warnings: FitWarningCode[] = [];
  const isEst = profile.isInseamEstimated || profile.inseamCm <= 0;
  const inseam = isEst ? profile.heightCm * 0.46 : profile.inseamCm;
  const isAnomaly = detectAnomaly(profile);

  if (isEst) warnings.push('ESTIMATED_INSEAM');
  if (profile.heightCm < 150 || profile.heightCm > 205) warnings.push('EXTREME_HEIGHT');
  if (isAnomaly) warnings.push('ANOMALY_PROPORTIONS');

  const torso = profile.heightCm - inseam;
  const flex = FLEX_DELTAS[profile.flexibility ?? 'medium'];
  const postureId = profile.posture ?? 'balance';
  const posture = postureDeltaMm(postureId, profile.discipline);
  const ape = profile.armSpanCm ? (profile.armSpanCm - profile.heightCm) * 0.4 : 0;

  const discipline = profile.discipline;
  const stackCurve = STACK_CURVES[discipline];
  const reachCurve = REACH_CURVES[discipline];
  const targetStackMm = Math.round(
    inseam * stackCurve.slope + stackCurve.base + flex.s + posture.s,
  );
  const targetReachMm = Math.round(
    torso * reachCurve.slope + reachCurve.base + flex.r + posture.r + ape,
  );

  const stackIdx = getStep(inseam, INSEAM_CUTS);
  const postureIdx = posture.r > 0 ? 1 : posture.r < 0 ? -1 : 0;
  const reachMetric =
    torso +
    ape / 3 +
    postureIdx +
    (profile.flexibility === 'high' ? 3 : profile.flexibility === 'low' ? -2 : 0);
  const reachIdx = getStep(reachMetric, REACH_CUTS);

  let rawIdx: number;
  if (Math.abs(reachIdx - stackIdx) > 1) {
    warnings.push('DISPROPORTION_REACH_PRIORITY');
    rawIdx = (stackIdx + reachIdx * 2) / 3;
  } else {
    rawIdx = (stackIdx + reachIdx) / 2;
  }

  const finalIdx = Math.min(
    7,
    Math.max(0, Math.round(rawIdx) + (postureId === 'sport' ? SPORT_SIZE_INDEX_BIAS : 0)),
  );
  const labels = SIZE_LABELS[discipline];
  const secondarySizeLabel =
    Math.abs(rawIdx - finalIdx) >= 0.35 && finalIdx < 7 ? labels[finalIdx + 1] : undefined;

  const shoeSizeEu = profile.shoeSizeEu ?? 40;
  const toeOverlapRisk =
    discipline !== 'mtb' &&
    ((finalIdx <= 1 && shoeSizeEu >= 37) || (finalIdx <= 2 && shoeSizeEu >= 43));

  return {
    recommendedSizeLabel: labels[finalIdx],
    secondarySizeLabel,
    targetStackMm,
    targetReachMm,
    crankLengthMm: pickCrankLength(inseam),
    toeOverlapRisk,
    warnings,
    isAnomaly,
    saddleHeightMm: Math.round(inseam * 10 * SADDLE_FACTORS[discipline]),
    stemRangeMm: stemRangeMm(discipline, finalIdx, postureId),
    inseamCm: Math.round(inseam * 10) / 10,
  };
}
