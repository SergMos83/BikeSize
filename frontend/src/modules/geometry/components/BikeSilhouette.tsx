import { toPolyline, type BikeShape, type Vec } from '../services/bikeGeometry';

export interface BikeSilhouetteProps {
  shape: BikeShape;
  /** Maps millimetre coordinates into the drawing viewport. */
  project: (point: Vec) => Vec;
  color: string;
  /** Pixels per millimetre, used for the wheel radius. */
  scale: number;
  dashed?: boolean;
  opacity?: number;
}

/**
 * One frame silhouette: wheels tangent to the ground, a subtly filled front
 * triangle, chainstay / seatstay meeting at the rear axle, a crowned fork, the
 * refined saddle profile and the discipline handlebar.
 */
export function BikeSilhouette({
  shape,
  project,
  color,
  scale,
  dashed = false,
  opacity = 1,
}: BikeSilhouetteProps) {
  const p = project;
  const bb = p(shape.bb);
  const rear = p(shape.rearAxle);
  const front = p(shape.frontAxle);
  const stTop = p(shape.stTop);
  const htTop = p(shape.htTop);
  const htBot = p(shape.htBot);
  const saddle = p(shape.saddle);
  const stemTip = p(shape.stemTip);
  const radius = shape.wheelRadiusMm * scale;
  const triangle = toPolyline([bb, stTop, htTop, htBot, bb]);

  const wheel = (center: Vec, key: string) => (
    <g key={key}>
      <circle cx={center.x} cy={center.y} r={radius} fill="none" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.4" />
      <circle cx={center.x} cy={center.y} r={radius * 0.82} fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1" strokeDasharray="3 4" />
      <circle cx={center.x} cy={center.y} r="2" fill="currentColor" fillOpacity="0.5" />
    </g>
  );

  return (
    <g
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
      {/* Main triangle: subtle translucent fill under the outline. */}
      <polygon points={triangle} fill={color} fillOpacity={0.06} stroke="none" />
      <polyline points={triangle} />
      {/* Chainstay + seatstay meet exactly at the rear axle. */}
      <line x1={bb.x} y1={bb.y} x2={rear.x} y2={rear.y} />
      <line x1={stTop.x} y1={stTop.y} x2={rear.x} y2={rear.y} />
      {/* Fork from the head tube bottom to the front axle + crown race. */}
      <line x1={htBot.x} y1={htBot.y} x2={front.x} y2={front.y} strokeWidth="2.2" />
      <line
        x1={htBot.x - 3.2}
        y1={htBot.y + 1.4}
        x2={htBot.x + 4.6}
        y2={htBot.y - 1.6}
        strokeWidth="3.4"
      />
      {/* Seat post + refined saddle profile (tail left, nose right). */}
      <line x1={stTop.x} y1={stTop.y} x2={saddle.x} y2={saddle.y} strokeWidth="2" />
      <path
        d={`M ${saddle.x - 13} ${saddle.y + 2} Q ${saddle.x - 8} ${saddle.y - 1.4} ${saddle.x - 2} ${saddle.y - 1} L ${saddle.x + 10} ${saddle.y + 1.6}`}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <line x1={htTop.x} y1={htTop.y} x2={stemTip.x} y2={stemTip.y} strokeWidth="2" />
      <polyline points={toPolyline(shape.handlebar.map(p))} strokeWidth={shape.flatBar ? 3 : 2.4} />
    </g>
  );
}

export default BikeSilhouette;
