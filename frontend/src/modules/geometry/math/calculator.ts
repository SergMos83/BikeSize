import type {
  CrankLength,
  Discipline,
  FitCalculationResult,
  FitWarningCode,
  Posture,
  RiderProfile,
} from '../types/geometry.types';

/** Full fit output: public contract plus the derived saddle / stem targets. */
export type FitResult = FitCalculationResult & {
  saddleHeightMm: number;
  stemRangeMm: [number, number];
};

/** Frame size labels per discipline, indexed 0..7. */
const SIZE_LABELS: Record<Discipline, string[]> = {
  road: ['XXXS', 'XXS / 47', 'S / 51', 'M / 54', 'M/L / 56', 'L / 56', 'L / 58', 'XXL / 62+'],
  gravel: ['XXXS', 'XXS / 47', 'S / 51', 'M / 54', 'M/L / 56', 'L / 56', 'L / 58', 'XL'],
  mtb: ['XS', 'S', 'S', 'M', 'M', 'L', 'XL', 'XXL'],
  city: ['XS', 'S', 'S/M', 'M', 'M/L', 'L', 'XL', 'XXL'],
};

/** Inseam cut-offs (cm) mapped onto the 0..7 size index. */
const INSEAM_CUTS = [70, 75, 79, 83.2, 85.5, 88, 95];

/** Torso/reach metric cut-offs (cm) mapped onto the 0..7 size index. */
const REACH_CUTS = [81, 87, 92, 95.3, 97.5, 100.5, 106];

/** Target stack multipliers per discipline. */
const STACK_FACTORS: Record<Discipline, number> = {
  road: 6.65,
  gravel: 6.95,
  mtb: 7.55,
  city: 7.2,
};

/** Target reach multipliers per discipline. */
const REACH_FACTORS: Record<Discipline, number> = {
  road: 3.15,
  gravel: 3.1,
  mtb: 3.65,
  city: 3.3,
};

/** Target reach intercepts (mm) per discipline. */
const REACH_BASES: Record<Discipline, number> = {
  road: 88,
  gravel: 82,
  mtb: 105,
  city: 95,
};

/** Saddle height per cm of inseam — hybrids sit marginally higher than MTB. */
const SADDLE_FACTORS: Record<Discipline, number> = {
  road: 0.883,
  gravel: 0.88,
  mtb: 0.875,
  city: 0.884,
};

/** Comfortable stem length windows (mm): flat city bars, short MTB stems. */
const STEM_RANGES: Record<Discipline, [number, number]> = {
  road: [90, 110],
  gravel: [90, 110],
  mtb: [40, 60],
  city: [70, 90],
};

/**
 * Always-visible posture preset → stack / reach correction (mm).
 *
 * Independent of the Pro `flexibility` buckets below: `Спорт` pulls the bars down
 * and forward, `Комфорт` lifts them and shortens the reach.
 */
const POSTURE_DELTAS: Record<Posture, { s: number; r: number }> = {
  sport: { s: -5, r: 5 },
  balance: { s: 0, r: 0 },
  comfort: { s: 5, r: -5 },
};

/** Returns the size step for `val`; values above every cut-off land on the last step. */
const getStep = (val: number, cuts: number[]): number => {
  const i = cuts.findIndex((c) => val < c);
  return i === -1 ? cuts.length : i;
};

/** Resolves the crank length (mm) from inseam. */
const pickCrankLength = (inseam: number): CrankLength =>
  inseam < 75 ? 165 : inseam <= 81 ? 170 : inseam <= 86 ? 172.5 : 175;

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
  const flex =
    profile.flexibility === 'low'
      ? { s: 12, r: -8 }
      : profile.flexibility === 'high'
        ? { s: -12, r: 8 }
        : { s: 0, r: 0 };
  const posture = POSTURE_DELTAS[profile.posture ?? 'balance'];
  const ape = profile.armSpanCm ? (profile.armSpanCm - profile.heightCm) * 0.4 : 0;

  const discipline = profile.discipline;
  const targetStackMm = Math.round(inseam * STACK_FACTORS[discipline] + flex.s + posture.s);
  const targetReachMm = Math.round(
    torso * REACH_FACTORS[discipline] + REACH_BASES[discipline] + flex.r + posture.r + ape,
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

  const finalIdx = Math.min(7, Math.max(0, Math.round(rawIdx)));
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
    stemRangeMm: STEM_RANGES[discipline],
  };
}
