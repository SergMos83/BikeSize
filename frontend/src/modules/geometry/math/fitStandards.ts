/**
 * Modern 2024–2026 bike-fit standards — the single calibration source of
 * `calculator.ts`.
 *
 * The stack / reach curves are least-squares fits of the median geometry of the
 * 1,630-frame seed catalog (`backend/seeds/*.json`), sampled at five rider
 * heights (160/170/178/185/192 cm) and trimmed to modern race / all-road /
 * trail / commuter geometry. Each curve is `value = slope × metric + base`:
 * stack grows with the inseam, reach with the torso (`height − inseam`).
 *
 * Crank lengths follow the 2024–2026 short-crank consensus: 165 mm for short
 * inseams (hip-angle clearance), 172.5 mm for the 82.5–88.5 cm band (the vast
 * majority of 175–188 cm riders) and 175 mm only above 188 cm.
 */
import type { CrankLength, Discipline, Posture } from '../types/geometry.types';

/** `value = slope × metric + base` (millimetres). */
export interface FitCurve {
  slope: number;
  base: number;
}

/** Target stack per discipline: `inseamCm × slope + base`. */
export const STACK_CURVES: Record<Discipline, FitCurve> = {
  road: { slope: 4.75, base: 165 },
  gravel: { slope: 5, base: 163.5 },
  mtb: { slope: 2.6, base: 399.5 },
  city: { slope: 4.2, base: 258.5 },
};

/** Target reach per discipline: `torsoCm × slope + base`. */
export const REACH_CURVES: Record<Discipline, FitCurve> = {
  road: { slope: 1.86, base: 215 },
  gravel: { slope: 2.5, base: 141.25 },
  mtb: { slope: 6.2, base: -136 },
  city: { slope: 2.7, base: 148.75 },
};

/**
 * Posture preset → cockpit shift (mm).
 *
 * Independent of the Pro `flexibility` buckets: `Спорт` drops the bars 14 mm and
 * pushes them 10 mm forward, `Комфорт` lifts them 15 mm and pulls them 9 mm back.
 */
export const POSTURE_DELTAS: Record<Posture, { s: number; r: number }> = {
  sport: { s: -14, r: 10 },
  balance: { s: 0, r: 0 },
  comfort: { s: 15, r: -9 },
};

/** Frame size labels per discipline, indexed 0..7. */
export const SIZE_LABELS: Record<Discipline, string[]> = {
  road: ['XXXS', 'XXS / 47', 'S / 51', 'M / 54', 'M/L / 56', 'L / 56', 'L / 58', 'XXL / 62+'],
  gravel: ['XXXS', 'XXS / 47', 'S / 51', 'M / 54', 'M/L / 56', 'L / 56', 'L / 58', 'XL'],
  mtb: ['XS', 'S', 'S', 'M', 'M', 'L', 'XL', 'XXL'],
  city: ['XS', 'S', 'S/M', 'M', 'M/L', 'L', 'XL', 'XXL'],
};

/** Inseam cut-offs (cm) mapped onto the 0..7 size index. */
export const INSEAM_CUTS = [70, 75, 79, 83.2, 85.5, 88, 95];

/** Torso/reach metric cut-offs (cm) mapped onto the 0..7 size index. */
export const REACH_CUTS = [81, 87, 92, 95.3, 97.5, 100.5, 106];

/** Saddle height per cm of inseam — hybrids sit marginally higher than MTB. */
export const SADDLE_FACTORS: Record<Discipline, number> = {
  road: 0.883,
  gravel: 0.88,
  mtb: 0.875,
  city: 0.884,
};

/** Comfortable stem length windows (mm): flat city bars, short MTB stems. */
export const STEM_RANGES: Record<Discipline, [number, number]> = {
  road: [90, 110],
  gravel: [90, 110],
  mtb: [40, 60],
  city: [70, 90],
};

/**
 * Modern crank ladder — every bucket is exclusive of its upper bound:
 * `< 75.5` → 165, `< 82.5` → 170, `< 88.6` → 172.5, otherwise 175 mm.
 */
export const CRANK_LENGTH_STEPS: readonly { belowInseamCm: number; crank: CrankLength }[] = [
  { belowInseamCm: 75.5, crank: 165 },
  { belowInseamCm: 82.5, crank: 170 },
  { belowInseamCm: 88.6, crank: 172.5 },
];

/** Resolves the modern crank length (mm) from the inseam. */
export function pickCrankLength(inseamCm: number): CrankLength {
  const step = CRANK_LENGTH_STEPS.find(({ belowInseamCm }) => inseamCm < belowInseamCm);
  return step ? step.crank : 175;
}
