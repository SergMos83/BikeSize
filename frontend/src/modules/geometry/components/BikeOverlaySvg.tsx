import type { CatalogFrame } from '../types/geometry.types';
import { REACH_TERM, STACK_TERM } from '../math/fitTerms';
import { computeFrameNodes, type FrameNodes } from '../svg/frameNodes';
import { alignFrameNodes, type FrameAlignment } from '../svg/frameAlignment';
import { buildFrameViewport } from '../svg/frameViewport';
import BikeMetricPill from './BikeMetricPill';
import TubularFramePath from './TubularFramePath';

/** One contour of the overlay. */
export interface OverlayFrame {
  frame: CatalogFrame;
  accent: 'blue' | 'orange';
}

export interface BikeOverlaySvgProps {
  frames: OverlayFrame[];
  /** `ground` (default) rests both tire bottoms on `y = 0`; `bb` pins BB at `(0, 0)`. */
  alignment?: FrameAlignment;
}

const BLUE = '#2E8BE6';
const ORANGE = '#F97316';

/**
 * Auto-scaled tubular overlay of the checked bikes.
 *
 * Both contours come from `computeFrameNodes`: real stack / reach / angles and,
 * when the API exposes them, real head tube, seat tube, chainstay, BB drop and
 * wheelbase values. Missing fields fall back per discipline. `alignment`
 * (`По земле` / `По каретке`) decides whether the tire bottoms or the bottom
 * brackets are the shared reference; the viewport is recomputed from both
 * wheels, so a small road frame and an XL MTB frame always fit together.
 */
export function BikeOverlaySvg({ frames, alignment = 'ground' }: BikeOverlaySvgProps) {
  if (frames.length === 0) {
    return (
      <p className="rounded-xl bg-soft px-3 py-6 text-center text-[11px] leading-snug text-muted ring-1 ring-line">
        Отметьте «контур» у одного или двух байков — покажу наложение геометрий по кареточному узлу
      </p>
    );
  }

  const nodes = frames.map((item) => alignFrameNodes(computeFrameNodes(item.frame), alignment));
  const viewport = buildFrameViewport(nodes);
  const p = viewport.project;
  const scale = Math.abs(p({ x: 1000, y: 0 }).x - p({ x: 0, y: 0 }).x) / 1000;
  const groundY = Math.min(...nodes.map((item) => item.groundY));
  const ground = p({ x: 0, y: groundY });

  const contour = (item: FrameNodes, color: string) => {
    const rear = p(item.rearAxle);
    const front = p(item.frontAxle);
    const bb = p(item.bb);
    const radius = item.wheelRadiusMm * scale;

    return (
      <g key={color} stroke={color} fill="none" strokeLinecap="round" strokeLinejoin="round">
        <circle cx={rear.x} cy={rear.y} r={radius} strokeWidth="1.2" strokeOpacity="0.35" strokeDasharray="4 4" />
        <circle cx={front.x} cy={front.y} r={radius} strokeWidth="1.2" strokeOpacity="0.35" strokeDasharray="4 4" />
        <TubularFramePath nodes={item} project={p} color={color} />
        <circle cx={rear.x} cy={rear.y} r="2" fill={color} fillOpacity="0.45" stroke="none" />
        <circle cx={front.x} cy={front.y} r="2" fill={color} fillOpacity="0.45" stroke="none" />
        <circle cx={bb.x} cy={bb.y} r="3.2" fill={color} stroke="none" />
      </g>
    );
  };

  const leftEdge = Math.min(...nodes.map((item) => item.frontAxle.x - item.wheelRadiusMm));
  const rightEdge = Math.max(...nodes.map((item) => item.rearAxle.x + item.wheelRadiusMm));

  return (
    <svg
      viewBox={`0 0 ${viewport.width} ${viewport.height}`}
      className="h-auto w-full select-none"
      role="img"
      data-alignment={alignment}
      aria-label={`Наложение геометрий: ${frames
        .map((item) => `${item.frame.brand} ${item.frame.model} ${item.frame.sizeLabel}`)
        .join(', ')}`}
    >
      <line
        data-ground-line="true"
        x1={p({ x: leftEdge, y: groundY }).x}
        y1={ground.y}
        x2={p({ x: rightEdge, y: groundY }).x}
        y2={ground.y}
        stroke="currentColor"
        strokeOpacity="0.25"
        strokeWidth="1.2"
        strokeDasharray="6 4"
      />

      {frames.map((item, index) => contour(nodes[index], item.accent === 'orange' ? ORANGE : BLUE))}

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
