import type {
  FitCalculationResult,
  FitWarningCode,
  Posture,
  RiderProfile,
} from '../types/geometry.types';
import {
  COMFORT_ALTERNATIVE_HINT,
  INSEAM_CUTS,
  PRO_ALTERNATIVE_HINT,
  RACE_ALTERNATIVE_HINT,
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
import { computeProPelotonTargets, proPelotonSizeIndex } from './proPelotonFit';
import { computeCrankFitAdjustments, type CrankFitAdjustments } from './crankFitAdjustments';

/** Full fit output: public contract plus the derived saddle / stem targets. */
export type FitResult = FitCalculationResult & {
  saddleHeightMm: number;
  stemRangeMm: [number, number];
  /** Crank override compensation (saddle / drop / reach deltas + tips). */
  crankFitAdjustments?: CrankFitAdjustments;
  /** Inseam the fit was computed with (measured, or the 0.46 × height estimate). */
  inseamCm: number;
  /** Dual-size range: the compact / taller second recommendation. */
  alternativeSizeLabel?: string;
  /** One-line explanation of the `alternativeSizeLabel` choice. */
  alternativeHint?: string;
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

/** Dual-size alternative of the results card (`undefined` at the grid edges). */
function alternativeSize(
  finalIdx: number,
  posture: Posture,
  isPro: boolean,
  labels: string[],
): { label?: string; hint?: string } {
  if (isPro) {
    const idx = finalIdx < 7 ? finalIdx + 1 : Math.max(0, finalIdx - 1);
    return idx === finalIdx ? {} : { label: labels[idx], hint: PRO_ALTERNATIVE_HINT };
  }
  if (posture === 'comfort') {
    return finalIdx < 7 ? { label: labels[finalIdx + 1], hint: COMFORT_ALTERNATIVE_HINT } : {};
  }
  return finalIdx > 0 ? { label: labels[finalIdx - 1], hint: RACE_ALTERNATIVE_HINT } : {};
}

/**
 * Computes the target fit for a rider profile.
 * Pure function: no I/O, no side effects.
 *
 * The calibration numbers (discipline curves, posture offsets, crank ladder and
 * the sizing grid) live in `fitStandards.ts`; this module only combines them.
 * `posture === 'pro_peloton'` swaps the discipline curves for the WorldTour
 * regression trends of `proPelotonFit.ts` and recommends the compact pro size;
 * `city` has no pro setups, so it runs the clean `sport` fallback.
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
  const discipline = profile.discipline;
  const requestedPosture = profile.posture ?? 'balance';
  const postureId: Posture =
    requestedPosture === 'pro_peloton' && discipline === 'city' ? 'sport' : requestedPosture;
  const proTargets =
    postureId === 'pro_peloton' ? computeProPelotonTargets(profile.heightCm, discipline) : null;
  const posture = postureDeltaMm(postureId, discipline);
  const ape = profile.armSpanCm ? (profile.armSpanCm - profile.heightCm) * 0.4 : 0;

  const stackCurve = STACK_CURVES[discipline];
  const reachCurve = REACH_CURVES[discipline];
  const targetStackMm = proTargets
    ? Math.round(proTargets.stackMm + flex.s)
    : Math.round(inseam * stackCurve.slope + stackCurve.base + flex.s + posture.s);
  const targetReachMm = proTargets
    ? Math.round(proTargets.reachMm + flex.r + ape)
    : Math.round(torso * reachCurve.slope + reachCurve.base + flex.r + posture.r + ape);

  const stackIdx = getStep(inseam, INSEAM_CUTS);
  // The pro size is interpolated from the standard balance grid, so the pro
  // posture offset must not shift the reach bucket.
  const postureIdx = proTargets ? 0 : posture.r > 0 ? 1 : posture.r < 0 ? -1 : 0;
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

  const balanceIdx = Math.min(7, Math.max(0, Math.round(rawIdx)));
  const finalIdx = proTargets
    ? proPelotonSizeIndex(discipline, balanceIdx, profile.heightCm)
    : Math.min(7, Math.max(0, balanceIdx + (postureId === 'sport' ? SPORT_SIZE_INDEX_BIAS : 0)));
  const labels = SIZE_LABELS[discipline];
  const secondarySizeLabel =
    !proTargets && Math.abs(rawIdx - finalIdx) >= 0.35 && finalIdx < 7
      ? labels[finalIdx + 1]
      : undefined;
  const alternative = alternativeSize(finalIdx, postureId, proTargets !== null, labels);

  const shoeSizeEu = profile.shoeSizeEu ?? 40;
  const toeOverlapRisk =
    discipline !== 'mtb' &&
    ((finalIdx <= 1 && shoeSizeEu >= 37) || (finalIdx <= 2 && shoeSizeEu >= 43));

  // Crank override: saddle raises/lowers by −delta, drop & effective reach follow.
  const crankFit = computeCrankFitAdjustments({
    recommendedCrankMm: pickCrankLength(inseam),
    selectedCrankMm: profile.selectedCrankMm,
    saddleHeightMm: Math.round(inseam * 10 * SADDLE_FACTORS[discipline]),
  });

  return {
    recommendedSizeLabel: labels[finalIdx],
    secondarySizeLabel,
    alternativeSizeLabel: alternative.label,
    alternativeHint: alternative.hint,
    targetStackMm,
    targetReachMm: targetReachMm + crankFit.effectiveReachDeltaMm,
    crankLengthMm: crankFit.selectedCrankMm,
    toeOverlapRisk,
    warnings,
    isAnomaly,
    saddleHeightMm: crankFit.saddleHeightMm,
    stemRangeMm: proTargets ? proTargets.stemRangeMm : stemRangeMm(discipline, finalIdx, postureId),
    inseamCm: Math.round(inseam * 10) / 10,
    crankFitAdjustments: crankFit,
  };
}
