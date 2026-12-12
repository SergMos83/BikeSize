import type { Discipline } from '../types/geometry.types';
import { toPolyline, type BikeShape, type Vec } from '../services/bikeGeometry';
import { SILHOUETTE_PRESETS, type SilhouetteJoint } from './silhouettePresets';
import { RearDerailleur, SilhouetteFork, SilhouetteWheel, Tube } from './silhouetteParts';

export interface BikeSilhouetteProps {
  shape: BikeShape;
  /** Maps millimetre coordinates into the drawing viewport. */
  project: (point: Vec) => Vec;
  color: string;
  /** Pixels per millimetre, used for the wheel radius. */
  scale: number;
  /** Picks the tube / fork / detail preset of the drawing. */
  discipline: Discipline;
  dashed?: boolean;
  opacity?: number;
}

/**
 * One frame silhouette: double-walled tubular tubes, tangent wheels with disc
 * rotors, a discipline-specific fork (thick two-stage MTB suspension vs slim
 * rigid blades), the rear derailleur cage, the saddle and the discipline bar.
 * No chain or cables are ever drawn, so the bottom bracket area stays clean.
 */
export function BikeSilhouette({
  shape,
  project,
  color,
  scale,
  discipline,
  dashed = false,
  opacity = 1,
}: BikeSilhouetteProps) {
  const preset = SILHOUETTE_PRESETS[discipline];
  const p = project;
  const joints: Record<SilhouetteJoint, Vec> = {
    bb: p(shape.bb),
    stTop: p(shape.stTop),
    htTop: p(shape.htTop),
    htBot: p(shape.htBot),
    rearAxle: p(shape.rearAxle),
    frontAxle: p(shape.frontAxle),
  };
  const radius = shape.wheelRadiusMm * scale;
  const saddle = p(shape.saddle);
  const bars = shape.handlebar.map(p);
  const last = bars[bars.length - 1];
  const triangle = toPolyline([joints.bb, joints.stTop, joints.htTop, joints.htBot]);

  return (
    <g data-silhouette={discipline} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <SilhouetteWheel center={joints.rearAxle} radius={radius} rotorRatio={preset.rotorRatio} color={color} opacity={opacity} />
      <SilhouetteWheel center={joints.frontAxle} radius={radius} rotorRatio={preset.rotorRatio} color={color} opacity={opacity} />

      {/* Subtle translucent front triangle under the tubes. */}
      <polygon points={triangle} fill={color} fillOpacity={0.06 * opacity} stroke="none" />

      {preset.tubes.map((tube) => (
        <Tube
          key={tube.id}
          from={joints[tube.from]}
          to={joints[tube.to]}
          width={tube.width}
          color={color}
          dashed={dashed}
          opacity={opacity}
        />
      ))}

      <SilhouetteFork
        htBot={joints.htBot}
        front={joints.frontAxle}
        preset={preset.fork}
        color={color}
        dashed={dashed}
        opacity={opacity}
      />

      {/* Seat post + saddle (tail left, nose right) and the stem. */}
      <Tube from={joints.stTop} to={saddle} width={2.4} color={color} dashed={dashed} opacity={opacity} />
      <path
        d={`M ${saddle.x - 13} ${saddle.y + 2} Q ${saddle.x - 8} ${saddle.y - 1.4} ${saddle.x - 2} ${saddle.y - 1} L ${saddle.x + 10} ${saddle.y + 1.6}`}
        stroke={color}
        strokeOpacity={opacity}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <line x1={joints.htTop.x} y1={joints.htTop.y} x2={bars[0].x} y2={bars[0].y} stroke={color} strokeOpacity={opacity} strokeWidth="2.6" />

      {/* Discipline bar: drop bar + hoods or a flat / swept commuter bar. */}
      <polyline points={toPolyline(bars)} stroke={color} strokeOpacity={opacity} strokeWidth={shape.flatBar ? 3 : 2.4} />
      {shape.flatBar ? null : <circle cx={bars[1].x} cy={bars[1].y} r="2.2" fill={color} fillOpacity={opacity * 0.8} />}
      {discipline === 'city' ? (
        <line x1={last.x} y1={last.y} x2={last.x - 5} y2={last.y + 6} stroke={color} strokeOpacity={opacity * 0.8} strokeWidth="2.6" />
      ) : null}

      {preset.derailleur ? <RearDerailleur rear={joints.rearAxle} radius={radius} color={color} /> : null}
    </g>
  );
}

export default BikeSilhouette;
