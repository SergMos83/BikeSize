import {
  arrowHeadPath,
  type DimensionLine,
} from '../services/bikeDimensions';
import type { Vec } from '../services/bikeGeometry';
import BikeMetricPill from './BikeMetricPill';

export interface BikeDimensionsProps {
  /** Already projected `СТЭК` line (BB centre → head-tube-top level). */
  stack: DimensionLine;
  /** Already projected `РИЧ` line, lifted above the top tube and the saddle. */
  reach: DimensionLine;
  /** Dashed guides rising from the BB axis / head tube top to the reach level. */
  extensions: readonly DimensionLine[];
  stackLabel: string;
  reachLabel: string;
}

const ACCENT = '#2E8BE6';
const HEAD = 4.5;
/** Gap between the lifted reach line and the bottom of its pill (px). */
const REACH_PILL_GAP = 5;

/**
 * Classic top-aligned `СТЭК` / `РИЧ` blueprint lines.
 *
 * A bold 2px dashed `СТЭК` axis rises from the bottom bracket to the head-tube-top
 * level, then two crisp 1.3px dashed extension guides carry that level up above
 * the saddle, where the solid `РИЧ` line runs horizontally between them. Every
 * leg ends in a sharp arrowhead: `СТЭК` sits in a pill along the vertical axis,
 * `РИЧ` in a pill just above the lifted horizontal line — the frame stays clear.
 */
export function BikeDimensions({
  stack,
  reach,
  extensions,
  stackLabel,
  reachLabel,
}: BikeDimensionsProps) {
  const stackMid: Vec = { x: stack.from.x, y: (stack.from.y + stack.to.y) / 2 };
  const reachMidX = (reach.from.x + reach.to.x) / 2;
  const corner = stack.to;

  return (
    <g>
      {/* Dashed extension guides: BB axis → lifted level, head tube top → same level. */}
      <g stroke={ACCENT} strokeWidth="1.3" strokeDasharray="4 3" strokeOpacity="0.6" fill="none">
        {extensions.map((line, index) => (
          <line
            key={`reach-ext-${index}`}
            x1={line.from.x}
            y1={line.from.y}
            x2={line.to.x}
            y2={line.to.y}
          />
        ))}
      </g>

      {/* `СТЭК` — vertical from the BB centre up to the header level. */}
      <g stroke={ACCENT} strokeWidth="2" strokeLinecap="round" fill="none">
        <line
          x1={stack.from.x}
          y1={stack.from.y}
          x2={stack.to.x}
          y2={stack.to.y}
          strokeDasharray="6 4"
        />
        <path d={arrowHeadPath(stack.to, { x: 0, y: -1 }, HEAD)} fill={ACCENT} stroke="none" />
        <path d={arrowHeadPath(stack.from, { x: 0, y: 1 }, HEAD)} fill={ACCENT} stroke="none" />
      </g>

      {/* `РИЧ` — horizontal above the saddle and the top tube, closed by the guides. */}
      <g stroke={ACCENT} strokeWidth="2" strokeLinecap="round" fill="none">
        <line x1={reach.from.x} y1={reach.from.y} x2={reach.to.x} y2={reach.to.y} />
        <path d={arrowHeadPath(reach.to, { x: 1, y: 0 }, HEAD)} fill={ACCENT} stroke="none" />
        <path d={arrowHeadPath(reach.from, { x: -1, y: 0 }, HEAD)} fill={ACCENT} stroke="none" />
      </g>

      {/* 90° right-angle marker at the header level. */}
      <path
        d={`M ${corner.x} ${corner.y + 8} L ${corner.x + 8} ${corner.y + 8} L ${corner.x + 8} ${corner.y}`}
        fill="none"
        stroke={ACCENT}
        strokeOpacity="0.75"
        strokeWidth="1.4"
        strokeLinecap="round"
      />

      <BikeMetricPill x={stackMid.x} y={stackMid.y + 7.5} text={stackLabel} />
      <BikeMetricPill x={reachMidX} y={reach.from.y - REACH_PILL_GAP} text={reachLabel} />
    </g>
  );
}

export default BikeDimensions;
