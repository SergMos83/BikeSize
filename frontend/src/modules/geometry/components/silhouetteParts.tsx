/**
 * Low-level drawing parts of the Tab 1 silhouette.
 *
 * Extracted from `BikeSilhouette` so the renderer keeps its single job (which
 * joints to connect, where the saddle and bars go) while the double-walled tube,
 * disc-rotor wheel, suspension fork and derailleur cage live here.
 */
import { toPolyline, type Vec } from '../services/bikeGeometry';
import type { ForkPreset } from './silhouettePresets';

const CARD = 'var(--c-card)';
/** Half of the visible wall thickness, px. */
const WALL = 0.95;
const DASH = '5 3';

export interface TubeProps {
  from: Vec;
  to: Vec;
  width: number;
  color: string;
  dashed: boolean;
  opacity: number;
}

/**
 * One double-walled tube: a colour wall, a card-coloured inner cutout (leaves two
 * parallel walls instead of a wire) and a subtle same-colour centreline.
 */
export function Tube({ from, to, width, color, dashed, opacity }: TubeProps) {
  const inner = Math.max(width - WALL * 2, 0.9);
  return (
    <g>
      <line
        x1={from.x}
        y1={from.y}
        x2={to.x}
        y2={to.y}
        stroke={color}
        strokeWidth={width}
        strokeOpacity={opacity}
        strokeDasharray={dashed ? DASH : undefined}
      />
      {dashed ? null : (
        <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke={CARD} strokeWidth={inner} strokeOpacity="0.92" />
      )}
      <line
        x1={from.x}
        y1={from.y}
        x2={to.x}
        y2={to.y}
        stroke={color}
        strokeWidth="0.7"
        strokeOpacity={opacity * 0.55}
        strokeDasharray={dashed ? DASH : undefined}
      />
    </g>
  );
}

export interface WheelProps {
  center: Vec;
  radius: number;
  rotorRatio: number;
  color: string;
  opacity: number;
}

/** Wheel with a low-opacity disc brake rotor ring at the hub. */
export function SilhouetteWheel({ center, radius, rotorRatio, color, opacity }: WheelProps) {
  return (
    <g>
      <circle cx={center.x} cy={center.y} r={radius} stroke={color} strokeOpacity={opacity * 0.45} strokeWidth="1.4" />
      <circle
        cx={center.x}
        cy={center.y}
        r={radius * 0.82}
        stroke={color}
        strokeOpacity={opacity * 0.2}
        strokeWidth="1"
        strokeDasharray="3 4"
      />
      <circle
        data-rotor
        cx={center.x}
        cy={center.y}
        r={radius * rotorRatio}
        stroke={color}
        strokeOpacity="0.35"
        strokeWidth="1.2"
      />
      <circle cx={center.x} cy={center.y} r="2" fill={color} fillOpacity={opacity * 0.5} stroke="none" />
    </g>
  );
}

export interface ForkProps {
  htBot: Vec;
  front: Vec;
  preset: ForkPreset;
  color: string;
  dashed: boolean;
  opacity: number;
}

/** Rigid blade or the two-stage MTB suspension fork (legs + stanchions + crown). */
export function SilhouetteFork({ htBot, front, preset, color, dashed, opacity }: ForkProps) {
  const dx = front.x - htBot.x;
  const dy = front.y - htBot.y;
  const length = Math.hypot(dx, dy) || 1;
  const dir = { x: dx / length, y: dy / length };
  const perp = { x: -dir.y, y: dir.x };
  const suspension = preset.style === 'suspension';
  const split = { x: htBot.x + dx * 0.62, y: htBot.y + dy * 0.62 };
  const crown = (sign: number) => ({
    x: htBot.x + perp.x * preset.crown * sign,
    y: htBot.y + perp.y * preset.crown * sign,
  });
  const crownA = crown(-1);
  const crownB = crown(1);

  return (
    <g data-fork={preset.style}>
      {suspension ? (
        // Upper stanchions reach a few pixels into the head tube.
        <Tube
          from={{ x: htBot.x - dir.x * 7, y: htBot.y - dir.y * 7 }}
          to={split}
          width={preset.stanchion}
          color={color}
          dashed={dashed}
          opacity={opacity}
        />
      ) : null}
      <Tube
        from={suspension ? split : htBot}
        to={front}
        width={preset.blade}
        color={color}
        dashed={dashed}
        opacity={opacity}
      />
      <line
        data-fork-crown
        x1={crownA.x}
        y1={crownA.y}
        x2={crownB.x}
        y2={crownB.y}
        stroke={color}
        strokeWidth={suspension ? 3.6 : 2.6}
        strokeOpacity={opacity}
        strokeLinecap="round"
      />
    </g>
  );
}

export interface DerailleurProps {
  rear: Vec;
  radius: number;
  color: string;
}

/** Minimalist rear derailleur cage: an angled bracket + two pulley circles. */
export function RearDerailleur({ rear, radius, color }: DerailleurProps) {
  const leg = Math.max(radius * 0.2, 7);
  const points: Vec[] = [
    { x: rear.x + 1, y: rear.y + 2 },
    { x: rear.x + leg, y: rear.y + leg },
    { x: rear.x + leg * 1.55, y: rear.y + leg * 0.62 },
  ];
  const pulley = Math.max(leg * 0.22, 1.6);
  return (
    <g
      data-derailleur
      stroke={color}
      strokeOpacity="0.55"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    >
      <polyline points={toPolyline(points)} />
      <circle cx={points[1].x} cy={points[1].y} r={pulley} />
      <circle cx={points[2].x} cy={points[2].y} r={pulley} />
    </g>
  );
}
