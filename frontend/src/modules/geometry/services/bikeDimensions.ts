/**
 * Classic bicycle-engineering blueprint dimension lines for the `СТЭК` / `РИЧ`
 * callouts.
 *
 * The drawing follows the standard top-aligned convention: the bold `СТЭК` axis
 * rises straight up from the bottom bracket centre to the **horizontal level of
 * the head tube top**, while `РИЧ` is lifted far above the top tube and the
 * saddle (`reachDimY`) so the horizontal leg never touches the frame. Two
 * dashed extension lines rise to that level: one continues the BB axis, the
 * other starts at the head tube top centre. Both legs form a crisp 90°
 * right-angle triangle above the front triangle — never a callout under the
 * frame.
 *
 * Everything is expressed in the same millimetre frame as `bikeGeometry.ts`
 * (BB at `(0, 0)`, `+y` up); the callers project the points into their viewport.
 */
import type { BikeShape, Vec } from './bikeGeometry';

/** One dimension line in millimetres, `from` → `to`. */
export interface DimensionLine {
  from: Vec;
  to: Vec;
}

/** The `СТЭК` / `РИЧ` pair of one frame plus its extension guides. */
export interface FrameDimensionLines {
  /** Vertical `СТЭК`: BB centre → head-tube-top level. */
  stack: DimensionLine;
  /** Horizontal `РИЧ`, lifted well above the top tube and the saddle. */
  reach: DimensionLine;
  /** 90° vertex where both legs meet (the vertical BB axis, at header height). */
  corner: Vec;
  /** Y (mm) of the lifted `РИЧ` line. */
  reachDimY: number;
  /** Highest point of the drawing (saddle / handlebar / head tube top), mm. */
  topY: number;
  /** Dashed guides rising to `reachDimY`: BB axis, then head tube top centre. */
  extensions: [DimensionLine, DimensionLine];
}

/** Default lift of the `РИЧ` line above the highest frame point (mm). */
export const DEFAULT_REACH_LIFT_MM = 30;

/** Rounded to 0.1 mm — keeps the generated SVG markup small. */
const round = (value: number): number => Math.round(value * 10) / 10;

/** Highest drawn point of the frame: the dimension line must clear all of them. */
function highestPointY(shape: BikeShape): number {
  return Math.max(
    shape.htTop.y,
    shape.saddle.y,
    shape.stemTip.y,
    ...shape.handlebar.map((point) => point.y),
  );
}

/**
 * Builds the `СТЭК` / `РИЧ` dimension lines of one frame.
 *
 * `options.reachLiftMm` is how far the horizontal `РИЧ` line is raised above the
 * highest drawn point (saddle / handlebar / head tube top). The visualizer
 * converts its pixel lift into millimetres so the drawing looks identical at
 * every scale.
 */
export function buildDimensionLines(
  shape: BikeShape,
  options: { reachLiftMm?: number } = {},
): FrameDimensionLines {
  const liftMm = options.reachLiftMm ?? DEFAULT_REACH_LIFT_MM;
  const corner: Vec = { x: shape.bb.x, y: shape.htTop.y };
  const topY = highestPointY(shape);
  const reachDimY = round(topY + liftMm);
  const anchor: Vec = { x: shape.bb.x, y: reachDimY };
  return {
    stack: { from: { x: shape.bb.x, y: shape.bb.y }, to: corner },
    reach: { from: anchor, to: { x: shape.htTop.x, y: reachDimY } },
    corner,
    reachDimY,
    topY,
    extensions: [
      // Continues the `СТЭК` axis from the header level up to the lifted line.
      { from: corner, to: anchor },
      // Rises from the head tube top centre to the same lifted level.
      { from: shape.htTop, to: { x: shape.htTop.x, y: reachDimY } },
    ],
  };
}

/**
 * Arrowhead path with the tip at `tip` pointing along `dir` (`dir` may be
 * unnormalised). `size` is the head length in the same units as the points.
 */
export function arrowHeadPath(tip: Vec, dir: Vec, size = 4): string {
  const length = Math.hypot(dir.x, dir.y) || 1;
  const ux = dir.x / length;
  const uy = dir.y / length;
  const baseX = tip.x - ux * size;
  const baseY = tip.y - uy * size;
  const wingX = -uy * size * 0.6;
  const wingY = ux * size * 0.6;
  return [
    `M ${round(baseX + wingX)} ${round(baseY + wingY)}`,
    `L ${round(tip.x)} ${round(tip.y)}`,
    `L ${round(baseX - wingX)} ${round(baseY - wingY)}`,
  ].join(' ');
}
