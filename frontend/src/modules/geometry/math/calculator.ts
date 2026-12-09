import type {
  CrankLength,
  Discipline,
  FitCalculationResult,
  FitWarningCode,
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
};

/** Inseam cut-offs (cm) mapped onto the 0..7 size index. */
const INSEAM_CUTS = [70, 75, 79, 83.2, 85.5, 88, 95];

/** Torso/reach metric cut-offs (cm) mapped onto the 0..7 size index. */
const REACH_CUTS = [81, 87, 92, 95.3, 97.5, 100.5, 106];

/** Target stack multipliers per discipline. */
const STACK_FACTORS: Record<Discipline, number> = { road: 6.65, gravel: 6.95, mtb: 7.55 };

/** Target reach multipliers per discipline. */
const REACH_FACTORS: Record<Discipline, number> = { road: 3.15, gravel: 3.1, mtb: 3.65 };

/** Target reach intercepts (mm) per discipline. */
const REACH_BASES: Record<Discipline, number> = { road: 88, gravel: 82, mtb: 105 };

/** Returns the size step for `val`; values above every cut-off land on the last step. */
const getStep = (val: number, cuts: number[]): number => {
  const i = cuts.findIndex((c) => val < c);
  return i === -1 ? cuts.length : i;
};

/** Resolves the crank length (mm) from inseam. */
const pickCrankLength = (inseam: number): CrankLength =>
  inseam < 75 ? 165 : inseam <= 81 ? 170 : inseam <= 86 ? 172.5 : 175;

/**
 * Computes the target fit for a rider profile.
 * Pure function: no I/O, no side effects.
 */
export function calculateRiderFit(profile: RiderProfile): FitResult {
  const warnings: FitWarningCode[] = [];
  const isEst = profile.isInseamEstimated || profile.inseamCm <= 0;
  const inseam = isEst ? profile.heightCm * 0.46 : profile.inseamCm;

  if (isEst) warnings.push('ESTIMATED_INSEAM');
  if (profile.heightCm < 150 || profile.heightCm > 205) warnings.push('EXTREME_HEIGHT');

  const torso = profile.heightCm - inseam;
  const flex =
    profile.flexibility === 'low'
      ? { s: 12, r: -8 }
      : profile.flexibility === 'high'
        ? { s: -12, r: 8 }
        : { s: 0, r: 0 };
  const ape = profile.armSpanCm ? (profile.armSpanCm - profile.heightCm) * 0.4 : 0;

  const discipline = profile.discipline;
  const targetStackMm = Math.round(inseam * STACK_FACTORS[discipline] + flex.s);
  const targetReachMm = Math.round(
    torso * REACH_FACTORS[discipline] + REACH_BASES[discipline] + flex.r + ape,
  );

  const stackIdx = getStep(inseam, INSEAM_CUTS);
  const reachMetric =
    torso +
    ape / 3 +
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
    saddleHeightMm: Math.round(inseam * 10 * (discipline === 'mtb' ? 0.875 : 0.883)),
    stemRangeMm: discipline === 'mtb' ? [40, 60] : [90, 110],
  };
}
