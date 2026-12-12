import { arrowHeadPath } from '../services/bikeDimensions';
import type { DimensionLine } from '../services/bikeDimensions';
import type { Vec } from '../services/bikeGeometry';
import BikeMetricPill from './BikeMetricPill';
import type { FitDimensionCardId } from './fitDimensionsMeta';

export interface FitDimensionOverlayProps {
  dimension: FitDimensionCardId;
  /** Projected start point: BB centre (saddle / crank) or steerer tube top (stem). */
  from: Vec;
  /** Projected end point: saddle top, pedal axle or handlebar clamp. */
  to: Vec;
  /** Already projected segments that receive the highlight stroke. */
  highlight: readonly DimensionLine[];
  /** Pill text, e.g. `540 мм`. */
  label: string;
  /** Pill offset from the line midpoint (px). */
  labelDx?: number;
  labelDy?: number;
}

/** Active personal measurement is always highlighted in brand orange. */
const ACCENT = '#F97316';
const HEAD = 4.5;

/**
 * Focused measurement overlay for one personal fit dimension.
 *
 * The matching frame segment (seat tube, crank arm, stem) gets a soft highlight
 * while a dashed two-arrow dimension line runs from one measurement anchor to the
 * other. The whole callout — highlight, line, end markers and value pill — is
 * bright orange (`#F97316`), so it stands apart from the blue `СТЭК` / `РИЧ`.
 */
export function FitDimensionOverlay({
  dimension,
  from,
  to,
  highlight,
  label,
  labelDx = 0,
  labelDy = 10,
}: FitDimensionOverlayProps) {
  const midX = (from.x + to.x) / 2;
  const midY = (from.y + to.y) / 2;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  const dir: Vec = { x: dx / length, y: dy / length };

  return (
    <g data-dimension={dimension}>
      <g stroke={ACCENT} strokeOpacity="0.35" strokeWidth="5" strokeLinecap="round" fill="none">
        {highlight.map((line, index) => (
          <line
            key={`highlight-${index}`}
            x1={line.from.x}
            y1={line.from.y}
            x2={line.to.x}
            y2={line.to.y}
          />
        ))}
      </g>

      <g stroke={ACCENT} strokeWidth="2" strokeLinecap="round" fill="none">
        <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} strokeDasharray="6 4" />
        <path d={arrowHeadPath(from, { x: -dir.x, y: -dir.y }, HEAD)} fill={ACCENT} stroke="none" />
        <path d={arrowHeadPath(to, dir, HEAD)} fill={ACCENT} stroke="none" />
        <circle cx={from.x} cy={from.y} r="2.4" fill={ACCENT} stroke="none" />
        <circle cx={to.x} cy={to.y} r="2.4" fill={ACCENT} stroke="none" />
      </g>

      <BikeMetricPill x={midX + labelDx} y={midY + labelDy} text={label} color={ACCENT} />
    </g>
  );
}

export default FitDimensionOverlay;
