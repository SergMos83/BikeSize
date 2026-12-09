import type { Discipline } from '../types/geometry.types';

/** Props for the parametric bike side-view drawing. */
export interface BikeSvgVisualizerProps {
  stackMm: number;
  reachMm: number;
  saddleHeightMm: number;
  crankLengthMm: number;
  discipline: Discipline;
  /** Optional overlay for comparison mode. */
  secondaryFrame?: { stackMm: number; reachMm: number; label?: string };
}

interface Point {
  x: number;
  y: number;
}

const BB: Point = { x: 165, y: 215 };
const SCALE = 0.24;
const SEAT_ANGLE_RAD = (73.5 * Math.PI) / 180;
const PRIMARY_COLOR = '#3b82f6';
const SECONDARY_COLOR = '#f97316';

interface FramePoints {
  rearAxle: Point;
  frontAxle: Point;
  htTop: Point;
  htBot: Point;
  stTop: Point;
}

function buildFramePoints(stackMm: number, reachMm: number, isMtb: boolean): FramePoints {
  const reachPx = reachMm * SCALE;
  const stackPx = stackMm * SCALE;
  const rearAxle: Point = {
    x: BB.x - (isMtb ? 105 : 98),
    y: BB.y - (isMtb ? 10 : 14),
  };
  const htTop: Point = { x: BB.x + reachPx, y: BB.y - stackPx };
  const htBot: Point = { x: htTop.x + 8, y: htTop.y + (isMtb ? 24 : 32) };
  const stTop: Point = {
    x: BB.x - stackPx * 0.27,
    y: BB.y - stackPx * 0.88,
  };
  const frontAxle: Point = {
    x: BB.x + reachPx + (isMtb ? 52 : 38),
    y: rearAxle.y,
  };
  return { rearAxle, frontAxle, htTop, htBot, stTop };
}

const fmt = (value: number): string => (Number.isInteger(value) ? String(value) : value.toFixed(1));

const toPoints = (points: Point[]): string => points.map((p) => `${p.x},${p.y}`).join(' ');

/**
 * Parametric bike side view: primary frame in blue, optional comparison frame in orange,
 * plus stack/reach dimension callouts (hidden in comparison mode).
 */
export function BikeSvgVisualizer({
  stackMm,
  reachMm,
  saddleHeightMm,
  crankLengthMm,
  discipline,
  secondaryFrame,
}: BikeSvgVisualizerProps) {
  const isMtb = discipline === 'mtb';
  const wheelRadius = isMtb ? 66 : 62;
  const frame = buildFramePoints(stackMm, reachMm, isMtb);
  const comparison = secondaryFrame
    ? buildFramePoints(secondaryFrame.stackMm, secondaryFrame.reachMm, isMtb)
    : null;

  const saddleDistance = saddleHeightMm * SCALE;
  const saddle: Point = {
    x: BB.x - Math.cos(SEAT_ANGLE_RAD) * saddleDistance,
    y: BB.y - Math.sin(SEAT_ANGLE_RAD) * saddleDistance,
  };
  const crankLengthPx = crankLengthMm * SCALE;
  const crankEnd: Point = {
    x: BB.x + crankLengthPx * Math.SQRT1_2,
    y: BB.y + crankLengthPx * Math.SQRT1_2,
  };

  const renderWheel = (center: Point) => (
    <circle
      key={`wheel-${center.x}`}
      cx={center.x}
      cy={center.y}
      r={wheelRadius}
      fill="none"
      stroke="currentColor"
      strokeOpacity="0.2"
      strokeWidth="1.5"
      strokeDasharray="5 4"
    />
  );

  const renderFrameShape = (points: FramePoints, color: string, dashed: boolean, opacity: number) => {
    const frameOutline = [
      points.rearAxle,
      points.stTop,
      points.htTop,
      points.htBot,
      BB,
      points.rearAxle,
    ];
    return (
      <g
        stroke={color}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity={opacity}
        strokeDasharray={dashed ? '4 3' : undefined}
      >
        <polyline points={toPoints(frameOutline)} fill="none" />
        <line x1={points.htBot.x} y1={points.htBot.y} x2={points.frontAxle.x} y2={points.frontAxle.y} />
      </g>
    );
  };

  return (
    <svg viewBox="0 0 420 280" className="w-full h-auto select-none" role="img" aria-label="Схема геометрии велосипеда">
      {renderWheel(frame.rearAxle)}
      {renderWheel(frame.frontAxle)}

      {!comparison && (
        <g stroke="currentColor" strokeOpacity="0.35" strokeWidth="1" strokeDasharray="4 3">
          <line x1={BB.x} y1={BB.y} x2={BB.x} y2={frame.htTop.y} />
          <line x1={BB.x} y1={frame.htTop.y} x2={frame.htTop.x} y2={frame.htTop.y} />
        </g>
      )}

      {comparison && renderFrameShape(comparison, SECONDARY_COLOR, true, 0.65)}
      {renderFrameShape(frame, PRIMARY_COLOR, false, 1)}

      <g stroke="#64748b" strokeWidth="3" strokeLinecap="round">
        <line x1={frame.stTop.x} y1={frame.stTop.y} x2={saddle.x} y2={saddle.y} />
        <line x1={saddle.x - 14} y1={saddle.y} x2={saddle.x + 12} y2={saddle.y} />
        <line x1={BB.x} y1={BB.y} x2={crankEnd.x} y2={crankEnd.y} />
      </g>

      {!comparison && (
        <g fill="currentColor" fillOpacity="0.6" fontSize="10" fontFamily="inherit">
          <text x={BB.x + 4} y={(BB.y + frame.htTop.y) / 2} textAnchor="start">
            Stack: {fmt(stackMm)} мм
          </text>
          <text x={(BB.x + frame.htTop.x) / 2} y={frame.htTop.y - 6} textAnchor="middle">
            Reach: {fmt(reachMm)} мм
          </text>
          <text x={saddle.x - 16} y={saddle.y - 8} textAnchor="end">
            Седло: {fmt(saddleHeightMm)} мм
          </text>
          <text x={crankEnd.x + 6} y={crankEnd.y + 4} textAnchor="start">
            Шатун: {fmt(crankLengthMm)}
          </text>
        </g>
      )}

      {comparison && secondaryFrame?.label ? (
        <text
          x={comparison.htTop.x + 10}
          y={comparison.htTop.y - 8}
          fill={SECONDARY_COLOR}
          fillOpacity="0.8"
          fontSize="10"
          textAnchor="start"
        >
          {secondaryFrame.label}
        </text>
      ) : null}
    </svg>
  );
}

export default BikeSvgVisualizer;
