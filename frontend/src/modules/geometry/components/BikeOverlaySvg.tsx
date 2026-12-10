import type { CatalogFrame } from '../types/geometry.types';
import { REACH_TERM, STACK_TERM } from '../math/fitTerms';
import {
  buildBikeShape,
  buildViewport,
  toPolyline,
  type BikeShape,
} from '../services/bikeGeometry';
import BikeMetricPill from './BikeMetricPill';

/** One contour of the overlay. */
export interface OverlayFrame {
  frame: CatalogFrame;
  accent: 'blue' | 'orange';
}

export interface BikeOverlaySvgProps {
  frames: OverlayFrame[];
}

const BLUE = '#2E8BE6';
const ORANGE = '#F97316';

/**
 * Auto-scaled, BB-aligned overlay of the checked bikes.
 *
 * Both contours are built by the same `buildBikeShape` used by the single-result
 * blueprint, so the wheels touch the shared ground line, the chainstay / seatstay
 * meet at the rear axle and the fork reaches the front axle for every frame. The
 * scale and the viewport are recomputed from the drawn geometries, so a small road
 * frame and an XL MTB frame both fit without clipping — and because both share the
 * bottom bracket origin, the stack / reach difference stays readable.
 */
export function BikeOverlaySvg({ frames }: BikeOverlaySvgProps) {
  if (frames.length === 0) {
    return (
      <p className="rounded-xl bg-soft px-3 py-6 text-center text-[11px] leading-snug text-muted ring-1 ring-line">
        Отметьте «контур» у одного или двух байков — покажу наложение геометрий по кареточному узлу
      </p>
    );
  }

  const shapes = frames.map((item) =>
    buildBikeShape({
      stackMm: item.frame.stackMm,
      reachMm: item.frame.reachMm,
      discipline: item.frame.discipline,
    }),
  );
  const viewport = buildViewport(shapes);
  const p = viewport.project;
  const scale = (p({ x: 1000, y: 0 }).x - p({ x: 0, y: 0 }).x) / 1000;
  const ground = p({ x: 0, y: shapes[0].groundY });

  const contour = (item: BikeShape, color: string) => {
    const rear = p(item.rearAxle);
    const front = p(item.frontAxle);
    const stTop = p(item.stTop);
    const htTop = p(item.htTop);
    const htBot = p(item.htBot);
    const bb = p(item.bb);
    const saddle = p(item.saddle);
    const stemTip = p(item.stemTip);
    const radius = item.wheelRadiusMm * scale;

    return (
      <g key={color} stroke={color} fill="none" strokeLinecap="round" strokeLinejoin="round">
        <circle cx={rear.x} cy={rear.y} r={radius} strokeWidth="1.2" strokeOpacity="0.35" strokeDasharray="4 4" />
        <circle cx={front.x} cy={front.y} r={radius} strokeWidth="1.2" strokeOpacity="0.35" strokeDasharray="4 4" />
        <polyline points={toPolyline([bb, stTop, htTop, htBot, bb])} strokeWidth="2.2" />
        <line x1={bb.x} y1={bb.y} x2={rear.x} y2={rear.y} strokeWidth="2" />
        <line x1={stTop.x} y1={stTop.y} x2={rear.x} y2={rear.y} strokeWidth="2" />
        <line x1={htBot.x} y1={htBot.y} x2={front.x} y2={front.y} strokeWidth="1.8" />
        <line x1={stTop.x} y1={stTop.y} x2={saddle.x} y2={saddle.y} strokeWidth="1.8" />
        <line x1={saddle.x - 8} y1={saddle.y} x2={saddle.x + 7} y2={saddle.y} strokeWidth="3" />
        <line x1={htTop.x} y1={htTop.y} x2={stemTip.x} y2={stemTip.y} strokeWidth="1.8" />
        <polyline points={toPolyline(item.handlebar.map(p))} strokeWidth={item.flatBar ? 2.6 : 2} />
        <circle cx={bb.x} cy={bb.y} r="3" fill={color} stroke="none" />
      </g>
    );
  };

  return (
    <svg
      viewBox={`0 0 ${viewport.width} ${viewport.height}`}
      className="h-auto w-full select-none"
      role="img"
      aria-label={`Наложение геометрий: ${frames
        .map((item) => `${item.frame.brand} ${item.frame.model} ${item.frame.sizeLabel}`)
        .join(', ')}`}
    >
      <line
        x1={p({ x: shapes[0].rearAxle.x - shapes[0].wheelRadiusMm, y: shapes[0].groundY }).x}
        y1={ground.y}
        x2={p({
          x: Math.max(...shapes.map((item) => item.frontAxle.x + item.wheelRadiusMm)),
          y: shapes[0].groundY,
        }).x}
        y2={ground.y}
        stroke="currentColor"
        strokeOpacity="0.25"
        strokeWidth="1.2"
      />

      {frames.map((item, index) => contour(shapes[index], item.accent === 'orange' ? ORANGE : BLUE))}

      {frames.map((item, index) => (
        <BikeMetricPill
          key={`pill-${item.accent}`}
          x={10}
          y={16 + index * 18}
          anchor="start"
          color={item.accent === 'orange' ? ORANGE : BLUE}
          text={`${STACK_TERM} ${item.frame.stackMm} · ${REACH_TERM} ${item.frame.reachMm}`}
        />
      ))}
    </svg>
  );
}

export default BikeOverlaySvg;
