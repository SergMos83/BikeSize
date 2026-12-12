/**
 * Modern 2025–2026 bike-fit standards — the single calibration source of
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
 *
 * Stem windows are discipline-specific and size-scaled, and the `staReachOffsetMm`
 * helper keeps steep-STA frames from being scored as "too long".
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

/** A stem length window in millimetres (`[min, max]`). */
export type StemRange = [number, number];

/**
 * 2025–2026 stem windows (mm) per discipline, split by the 0..7 size grid:
 * `[0]` XS/S (idx 0–2), `[1]` M/L (idx 3–5), `[2]` XL (idx 6–7).
 *
 * Modern gravel and MTB front centres are long, so their stems are much shorter
 * than the legacy road-style 90–110 mm: gravel 65–85, MTB 45–65.
 */
export const STEM_RANGES: Record<Discipline, [StemRange, StemRange, StemRange]> = {
  road: [
    [80, 100],
    [90, 110],
    [100, 120],
  ],
  gravel: [
    [60, 75],
    [65, 85],
    [75, 90],
  ],
  mtb: [
    [40, 55],
    [45, 65],
    [50, 70],
  ],
  city: [
    [50, 70],
    [60, 80],
    [70, 90],
  ],
};

/** Maps the 0..7 size index onto the XS/S, M/L or XL stem bucket. */
export function stemBucket(sizeIdx: number): 0 | 1 | 2 {
  if (sizeIdx <= 2) return 0;
  return sizeIdx <= 5 ? 1 : 2;
}

/** Size-aware stem window for the discipline and the 0..7 size index. */
export function stemRangeMm(discipline: Discipline, sizeIdx: number): StemRange {
  const [min, max] = STEM_RANGES[discipline][stemBucket(sizeIdx)];
  return [min, max];
}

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

/**
 * Seat Tube Angle (STA) effective-reach compensation.
 *
 * A classic 73.5° seat tube is the baseline. Every degree of a steeper modern
 * STA (75–77° on gravel / MTB) rotates the rider's pelvis forward over the BB,
 * so the same cockpit needs roughly 1.5 mm more Reach per degree. The offset is
 * clamped to `[-5, +8] mm` so slack city / cruiser angles cannot explode it.
 *
 * Mirrored by `sta_reach_offset_mm()` in the backend matching service — keep
 * both implementations in sync.
 */
export const STA_BASELINE_DEG = 73.5;
export const STA_REACH_FACTOR = 1.5;
export const STA_OFFSET_BOUNDS_MM: readonly [number, number] = [-5, 8];

/** Reach offset (mm) a candidate frame's STA adds to the rider's target. */
export function staReachOffsetMm(staDeg?: number | null): number {
  if (staDeg === null || staDeg === undefined || !Number.isFinite(staDeg)) return 0;
  const raw = (staDeg - STA_BASELINE_DEG) * STA_REACH_FACTOR;
  return Math.min(STA_OFFSET_BOUNDS_MM[1], Math.max(STA_OFFSET_BOUNDS_MM[0], raw));
}

/** Rider target Reach adjusted for a candidate frame's seat tube angle. */
export function effectiveTargetReachMm(targetReachMm: number, staDeg?: number | null): number {
  return targetReachMm + staReachOffsetMm(staDeg);
}
