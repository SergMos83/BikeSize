/**
 * Pro-peloton (WorldTour) targets from `test/pro_peloton_benchmarks.json`:
 * least-squares `stack(height)` / `reach(height)` per road / gravel discipline,
 * the preserved Pidcock–Schurter–Koretzky MTB ladder (75–85 mm stem) and a
 * `null` return for `city`, which the calculator runs as `sport`.
 */
import benchmarks from '../../../../../test/pro_peloton_benchmarks.json';
import type { Discipline } from '../types/geometry.types';
import { PRO_PELOTON_STEM_RANGES, type StemRange } from './fitStandards';

/** One snake_case row of the benchmark fixture. */
interface ProSetup { discipline: string; height_cm: number; frame_stack_mm: number; frame_reach_mm: number }

/** Least-squares trend `value = slope × heightCm + intercept`. */
export interface ProLine { slope: number; intercept: number }

/** Target cockpit of the `⚡ Профи` preset. */
export interface ProPelotonTargets { stackMm: number; reachMm: number; stemRangeMm: StemRange }

type ProDiscipline = 'road' | 'gravel' | 'mtb';

const SETUPS = benchmarks as readonly ProSetup[];

/** Least-squares line through arbitrary points (zero slope for an empty set). */
export function leastSquaresLine(points: readonly { x: number; y: number }[]): ProLine {
  const n = points.length;
  if (n === 0) return { slope: 0, intercept: 0 };
  const meanX = points.reduce((sum, point) => sum + point.x, 0) / n;
  const meanY = points.reduce((sum, point) => sum + point.y, 0) / n;
  let sxx = 0;
  let sxy = 0;
  for (const { x, y } of points) {
    sxx += (x - meanX) ** 2;
    sxy += (x - meanX) * (y - meanY);
  }
  const slope = sxx === 0 ? 0 : sxy / sxx;
  return { slope, intercept: meanY - slope * meanX };
}

/** Pro trend of one discipline and metric (stack / reach). */
function lineFor(discipline: ProDiscipline, key: 'frame_stack_mm' | 'frame_reach_mm'): ProLine {
  return leastSquaresLine(
    SETUPS.filter((setup) => setup.discipline === discipline).map((setup) => ({
      x: setup.height_cm,
      y: setup[key],
    })),
  );
}

const LINES: Record<ProDiscipline, { stack: ProLine; reach: ProLine }> = {
  road: { stack: lineFor('road', 'frame_stack_mm'), reach: lineFor('road', 'frame_reach_mm') },
  gravel: {
    stack: lineFor('gravel', 'frame_stack_mm'),
    reach: lineFor('gravel', 'frame_reach_mm'),
  },
  mtb: { stack: lineFor('mtb', 'frame_stack_mm'), reach: lineFor('mtb', 'frame_reach_mm') },
};

/** The three MTB benchmark riders mapped onto the 0..7 frame-size grid. */
const MTB_SIZE_ANCHORS: readonly { heightCm: number; sizeIdx: number }[] = [
  { heightCm: 170, sizeIdx: 1 },
  { heightCm: 173, sizeIdx: 3 },
  { heightCm: 180, sizeIdx: 5 },
];

/** Rounds and clamps a 0..7 frame-size index. */
function clampSizeIdx(value: number): number {
  return Math.min(7, Math.max(0, Math.round(value)));
}

/** Size index interpolated between Pidcock (S), Schurter (M) and Koretzky (L). */
export function mtbBenchmarkSizeIndex(heightCm: number): number {
  const first = MTB_SIZE_ANCHORS[0];
  const last = MTB_SIZE_ANCHORS[MTB_SIZE_ANCHORS.length - 1];
  if (heightCm <= first.heightCm) {
    return clampSizeIdx(first.sizeIdx - (first.heightCm - heightCm) / 5);
  }
  if (heightCm >= last.heightCm) {
    return clampSizeIdx(last.sizeIdx + (heightCm - last.heightCm) / 5);
  }
  for (let i = 1; i < MTB_SIZE_ANCHORS.length; i += 1) {
    const a = MTB_SIZE_ANCHORS[i - 1];
    const b = MTB_SIZE_ANCHORS[i];
    if (heightCm <= b.heightCm) {
      const ratio = (heightCm - a.heightCm) / (b.heightCm - a.heightCm);
      return clampSizeIdx(a.sizeIdx + ratio * (b.sizeIdx - a.sizeIdx));
    }
  }
  return last.sizeIdx;
}

/**
 * Frame-size grid index of the pro preset: road / gravel step one size below
 * the standard grid, MTB preserves the benchmark ladder, city keeps `sport`.
 */
export function proPelotonSizeIndex(
  discipline: Discipline,
  standardIdx: number,
  heightCm: number,
): number {
  if (discipline === 'mtb') return mtbBenchmarkSizeIndex(heightCm);
  if (discipline === 'city') return standardIdx;
  return Math.max(0, standardIdx - 1);
}

/** Pro target cockpit at one height; `city` returns `null` (→ sport fallback). */
export function computeProPelotonTargets(
  heightCm: number,
  discipline: Discipline,
): ProPelotonTargets | null {
  if (discipline === 'city') return null;
  const lines = LINES[discipline];
  return {
    stackMm: Math.round(lines.stack.slope * heightCm + lines.stack.intercept),
    reachMm: Math.round(lines.reach.slope * heightCm + lines.reach.intercept),
    stemRangeMm: PRO_PELOTON_STEM_RANGES[discipline],
  };
}
