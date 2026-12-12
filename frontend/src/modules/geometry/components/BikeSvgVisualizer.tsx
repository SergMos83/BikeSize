import type { Discipline } from '../types/geometry.types';
import { REACH_TERM, STACK_TERM } from '../math/fitTerms';
import {
  buildBikeShape,
  buildViewport,
  crankEndPoint,
  type Vec,
} from '../services/bikeGeometry';
import { buildDimensionLines, type DimensionLine } from '../services/bikeDimensions';
import BikeDimensions from './BikeDimensions';
import BikeMetricPill from './BikeMetricPill';
import BikeSilhouette from './BikeSilhouette';
import FitDimensionOverlay from './FitDimensionOverlay';
import type { ActiveFitDimension, FitDimensionCardId } from './fitDimensionsMeta';

/** Props for the parametric bike side-view drawing. */
export interface BikeSvgVisualizerProps {
  stackMm: number;
  reachMm: number;
  saddleHeightMm: number;
  crankLengthMm: number;
  discipline: Discipline;
  /** Selected interactive dimension; `stack_reach` keeps the classic view. */
  activeDimension?: ActiveFitDimension;
  /** Recommended stem range, shown on the `stem` overlay. */
  stemRangeMm?: [number, number];
  /** Optional second contour (`База и сравнение`). */
  secondaryFrame?: { stackMm: number; reachMm: number; label?: string };
}

/** One dimension callout prepared for the overlay component. */
interface OverlaySpec {
  dimension: FitDimensionCardId;
  from: Vec;
  to: Vec;
  highlight: DimensionLine[];
  label: string;
  labelDx?: number;
  labelDy?: number;
}

const PRIMARY_COLOR = '#2E8BE6';
const SECONDARY_COLOR = '#F97316';
/**
 * Screen pixels the horizontal `РИЧ` line is lifted above the highest drawn
 * point (saddle / handlebar / head tube top).
 */
const REACH_DIM_LIFT = 24;
/**
 * Extra headroom of the single-result blueprint: the lifted `РИЧ` line plus its
 * 15 px pill and a small margin must fit above the drawing.
 */
const TOP_PILL_CLEARANCE = REACH_DIM_LIFT + 26;

/**
 * Parametric bike side view.
 *
 * Every coordinate comes from `buildBikeShape` (millimetres, bottom bracket at
 * `(0, 0)`), so the wheels are always tangent to the ground line, the chainstay
 * and the seatstay meet exactly at the rear axle and the fork reaches the front
 * axle. Handlebars are drawn as a drop bar for `road` / `gravel` and as a flat
 * riser bar for `mtb`. The `СТЭК` / `РИЧ` callouts sit inside high-contrast pills.
 */
export function BikeSvgVisualizer({
  stackMm,
  reachMm,
  saddleHeightMm,
  crankLengthMm,
  discipline,
  activeDimension = 'stack_reach',
  stemRangeMm,
  secondaryFrame,
}: BikeSvgVisualizerProps) {
  const shape = buildBikeShape({ stackMm, reachMm, discipline, saddleHeightMm });
  const comparison = secondaryFrame
    ? buildBikeShape({ stackMm: secondaryFrame.stackMm, reachMm: secondaryFrame.reachMm, discipline })
    : null;
  const viewport = buildViewport(comparison ? [comparison, shape] : [shape], {
    topPadding: comparison || activeDimension !== 'stack_reach' ? undefined : TOP_PILL_CLEARANCE,
  });
  const p = viewport.project;

  const scale = (p({ x: 1000, y: 0 }).x - p({ x: 0, y: 0 }).x) / 1000;
  const bb = p(shape.bb);
  const ground = p({ x: 0, y: shape.groundY });
  const showStackReach = !comparison && activeDimension === 'stack_reach';
  // The lift is authored in pixels and converted to millimetres, so the gap
  // above the saddle looks identical at every scale.
  const dims = showStackReach
    ? buildDimensionLines(shape, { reachLiftMm: REACH_DIM_LIFT / scale })
    : null;

  const crankEnd = p(crankEndPoint(crankLengthMm));
  const saddlePt = p(shape.saddle);
  const stTopPt = p(shape.stTop);
  const htTopPt = p(shape.htTop);
  const stemPt = p(shape.stemTip);

  const overlay: OverlaySpec | null =
    comparison || activeDimension === 'stack_reach'
      ? null
      : activeDimension === 'saddle'
        ? {
            dimension: 'saddle',
            from: bb,
            to: saddlePt,
            highlight: [{ from: stTopPt, to: saddlePt }],
            label: `${saddleHeightMm} мм`,
            labelDx: 26,
            labelDy: 3,
          }
        : activeDimension === 'crank'
          ? {
              dimension: 'crank',
              from: bb,
              to: crankEnd,
              highlight: [{ from: bb, to: crankEnd }],
              label: `${crankLengthMm} мм`,
              labelDy: -4,
            }
          : {
              dimension: 'stem',
              from: htTopPt,
              to: stemPt,
              highlight: [{ from: htTopPt, to: stemPt }],
              label: stemRangeMm ? `${stemRangeMm[0]}–${stemRangeMm[1]} мм` : '—',
              labelDy: -5,
            };

  return (
    <svg
      viewBox={`0 0 ${viewport.width} ${viewport.height}`}
      className="h-auto w-full select-none"
      role="img"
      aria-label="Схема геометрии велосипеда"
    >
      <line
        x1={p({ x: shape.rearAxle.x - shape.wheelRadiusMm, y: shape.groundY }).x}
        y1={ground.y}
        x2={p({ x: shape.frontAxle.x + shape.wheelRadiusMm, y: shape.groundY }).x}
        y2={ground.y}
        stroke="currentColor"
        strokeOpacity="0.25"
        strokeWidth="1.2"
      />

      {comparison ? (
        <BikeSilhouette
          shape={comparison}
          project={p}
          color={SECONDARY_COLOR}
          scale={scale}
          discipline={discipline}
          dashed
          opacity={0.7}
        />
      ) : null}
      <BikeSilhouette shape={shape} project={p} color={PRIMARY_COLOR} scale={scale} discipline={discipline} />

      {/* Chainring at the BB centre + pedal axle at the crank tip. */}
      <circle
        cx={bb.x}
        cy={bb.y}
        r="9"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.45"
        strokeWidth="1.6"
      />
      <circle cx={bb.x} cy={bb.y} r="2.2" fill="currentColor" fillOpacity="0.6" />
      <line
        x1={bb.x}
        y1={bb.y}
        x2={crankEnd.x}
        y2={crankEnd.y}
        stroke="currentColor"
        strokeOpacity="0.55"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <circle cx={crankEnd.x} cy={crankEnd.y} r="3.4" fill="currentColor" fillOpacity="0.55" />

      {dims ? (
        <BikeDimensions
          stack={{ from: p(dims.stack.from), to: p(dims.stack.to) }}
          reach={{ from: p(dims.reach.from), to: p(dims.reach.to) }}
          extensions={dims.extensions.map((line) => ({
            from: p(line.from),
            to: p(line.to),
          }))}
          stackLabel={`${STACK_TERM} ${stackMm} мм`}
          reachLabel={`${REACH_TERM} ${reachMm} мм`}
        />
      ) : null}

      {overlay ? <FitDimensionOverlay {...overlay} /> : null}

      {comparison && secondaryFrame?.label ? (
        <BikeMetricPill
          x={p(comparison.htTop).x}
          y={p(comparison.htTop).y - 8}
          text={secondaryFrame.label}
          color={SECONDARY_COLOR}
        />
      ) : null}
    </svg>
  );
}

export default BikeSvgVisualizer;
