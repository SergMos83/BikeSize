import type { Discipline } from '../types/geometry.types';
import { REACH_TERM, STACK_TERM } from '../math/fitTerms';
import {
  buildBikeShape,
  buildViewport,
  crankEndPoint,
  toPolyline,
  type BikeShape,
  type Vec,
} from '../services/bikeGeometry';
import { buildDimensionLines } from '../services/bikeDimensions';
import BikeDimensions from './BikeDimensions';
import BikeMetricPill from './BikeMetricPill';

/** Props for the parametric bike side-view drawing. */
export interface BikeSvgVisualizerProps {
  stackMm: number;
  reachMm: number;
  saddleHeightMm: number;
  crankLengthMm: number;
  discipline: Discipline;
  /** Optional second contour (`База и сравнение`). */
  secondaryFrame?: { stackMm: number; reachMm: number; label?: string };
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
  secondaryFrame,
}: BikeSvgVisualizerProps) {
  const shape = buildBikeShape({ stackMm, reachMm, discipline, saddleHeightMm });
  const comparison = secondaryFrame
    ? buildBikeShape({ stackMm: secondaryFrame.stackMm, reachMm: secondaryFrame.reachMm, discipline })
    : null;
  const viewport = buildViewport(comparison ? [comparison, shape] : [shape], {
    topPadding: comparison ? undefined : TOP_PILL_CLEARANCE,
  });
  const p = viewport.project;

  const scale = (p({ x: 1000, y: 0 }).x - p({ x: 0, y: 0 }).x) / 1000;
  const bb = p(shape.bb);
  const ground = p({ x: 0, y: shape.groundY });
  // The lift is authored in pixels and converted to millimetres, so the gap
  // above the saddle looks identical at every scale.
  const dims = comparison
    ? null
    : buildDimensionLines(shape, { reachLiftMm: REACH_DIM_LIFT / scale });

  const contour = (item: BikeShape, color: string, dashed = false, opacity = 1) => {
    const rear = p(item.rearAxle);
    const front = p(item.frontAxle);
    const stTop = p(item.stTop);
    const htTop = p(item.htTop);
    const htBot = p(item.htBot);
    const saddle = p(item.saddle);
    const stemTip = p(item.stemTip);
    const radius = item.wheelRadiusMm * scale;
    const wheel = (center: Vec, key: string) => (
      <g key={`${key}-${color}`}>
        <circle cx={center.x} cy={center.y} r={radius} fill="none" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.4" />
        <circle cx={center.x} cy={center.y} r={radius * 0.82} fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1" strokeDasharray="3 4" />
        <circle cx={center.x} cy={center.y} r="2" fill="currentColor" fillOpacity="0.5" />
      </g>
    );

    return (
      <g
        key={`${color}-${dashed ? 'dash' : 'solid'}`}
        stroke={color}
        strokeOpacity={opacity}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={dashed ? '5 3' : undefined}
        fill="none"
      >
        {wheel(rear, 'rear')}
        {wheel(front, 'front')}
        {/* Main triangle. */}
        <polyline points={toPolyline([bb, stTop, htTop, htBot, bb])} />
        {/* Chainstay + seatstay meet exactly at the rear axle. */}
        <line x1={bb.x} y1={bb.y} x2={rear.x} y2={rear.y} />
        <line x1={stTop.x} y1={stTop.y} x2={rear.x} y2={rear.y} />
        {/* Fork from the head tube bottom to the front axle. */}
        <line x1={htBot.x} y1={htBot.y} x2={front.x} y2={front.y} strokeWidth="2.2" />
        {/* Seat post + saddle, stem + handlebar. */}
        <line x1={stTop.x} y1={stTop.y} x2={saddle.x} y2={saddle.y} strokeWidth="2" />
        <line x1={saddle.x - 11} y1={saddle.y} x2={saddle.x + 9} y2={saddle.y} strokeWidth="4" />
        <line x1={htTop.x} y1={htTop.y} x2={stemTip.x} y2={stemTip.y} strokeWidth="2" />
        <polyline points={toPolyline(item.handlebar.map(p))} strokeWidth={item.flatBar ? 3 : 2.4} />
      </g>
    );
  };

  const crankEnd = p(crankEndPoint(crankLengthMm));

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

      {comparison ? contour(comparison, SECONDARY_COLOR, true, 0.7) : null}
      {contour(shape, PRIMARY_COLOR)}

      {/* Crank arm. */}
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
