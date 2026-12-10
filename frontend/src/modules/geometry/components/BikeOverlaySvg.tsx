import type { CatalogFrame } from '../types/geometry.types';

/** One contour of the overlay. */
export interface OverlayFrame {
  frame: CatalogFrame;
  accent: 'blue' | 'orange';
}

export interface BikeOverlaySvgProps {
  frames: OverlayFrame[];
}

/** Everything below works in millimetres with the bottom bracket at (0, 0). */
interface Point {
  x: number;
  y: number;
}

interface Shape {
  rearAxle: Point;
  frontAxle: Point;
  htTop: Point;
  htBot: Point;
  stTop: Point;
  saddle: Point;
}

const BLUE = '#2E8BE6';
const ORANGE = '#F97316';
const PADDING_PX = 8;
/** 700c / 29" wheel radius. */
const WHEEL_RADIUS_MM = 352;
/** Head tube length used for the steering axis. */
const HEAD_TUBE_MM = 150;
/** Seat post + saddle above the seat tube top. */
const SEATPOST_MM = 170;
const SEAT_ANGLE_RAD = (73.5 * Math.PI) / 180;

/** Geometry of one frame relative to its bottom bracket. */
function buildShape(frame: CatalogFrame): Shape {
  const isMtb = frame.discipline === 'mtb';
  const chainstay = isMtb ? 435 : 410;
  const wheelbase = isMtb ? 1120 : 1000;
  const seatTubeLength = (frame.stackMm * 0.92) / Math.sin(SEAT_ANGLE_RAD);
  const stTop: Point = {
    x: -Math.cos(SEAT_ANGLE_RAD) * seatTubeLength,
    y: Math.sin(SEAT_ANGLE_RAD) * seatTubeLength,
  };
  return {
    rearAxle: { x: -chainstay, y: 0 },
    frontAxle: { x: wheelbase - chainstay, y: 0 },
    htTop: { x: frame.reachMm, y: frame.stackMm },
    htBot: { x: frame.reachMm + 30, y: frame.stackMm - HEAD_TUBE_MM },
    stTop,
    saddle: {
      x: stTop.x - Math.cos(SEAT_ANGLE_RAD) * SEATPOST_MM,
      y: stTop.y + Math.sin(SEAT_ANGLE_RAD) * SEATPOST_MM,
    },
  };
}

/** Rounded to one decimal place to keep the SVG markup small. */
const round = (value: number): number => Math.round(value * 10) / 10;

/**
 * Auto-scaled, BB-aligned overlay of the checked bikes.
 *
 * The scale and the viewport are recomputed from the actual geometries of the
 * drawn contours, so a small road frame and an XL MTB frame both fit inside the
 * card without clipping or shrinking to a dot — both share the same bottom
 * bracket origin, which is what makes the stack / reach difference readable.
 */
export function BikeOverlaySvg({ frames }: BikeOverlaySvgProps) {
  if (frames.length === 0) {
    return (
      <p className="rounded-xl bg-soft px-3 py-6 text-center text-[11px] leading-snug text-muted ring-1 ring-line">
        Отметьте «контур» у одного или двух байков — покажу наложение геометрий по кареточному узлу
      </p>
    );
  }

  const shapes = frames.map((item) => buildShape(item.frame));
  const xs = shapes.flatMap((shape) => [shape.rearAxle.x - WHEEL_RADIUS_MM, shape.frontAxle.x + WHEEL_RADIUS_MM, shape.saddle.x]);
  const ys = shapes.flatMap((shape) => [-WHEEL_RADIUS_MM, shape.saddle.y, shape.htTop.y]);

  const xMin = Math.min(...xs);
  const xMax = Math.max(...xs);
  const yMin = Math.min(...ys);
  const yMax = Math.max(...ys);

  // Fit the widest axis first; the other one simply leaves extra whitespace.
  const scale = Math.min(420 / (xMax - xMin), 260 / (yMax - yMin));
  const width = round((xMax - xMin) * scale + PADDING_PX * 2);
  const height = round((yMax - yMin) * scale + PADDING_PX * 2);
  const originX = PADDING_PX - xMin * scale;
  const originY = PADDING_PX + yMax * scale;

  const px = (point: Point) => ({
    x: round(originX + point.x * scale),
    y: round(originY - point.y * scale),
  });

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-auto w-full select-none"
      role="img"
      aria-label={`Наложение геометрий: ${frames.map((item) => item.frame.sizeLabel).join(', ')}`}
    >
      {frames.map((item, index) => {
        const shape = shapes[index];
        const color = item.accent === 'orange' ? ORANGE : BLUE;
        const rear = px(shape.rearAxle);
        const front = px(shape.frontAxle);
        const htTop = px(shape.htTop);
        const htBot = px(shape.htBot);
        const stTop = px(shape.stTop);
        const saddle = px(shape.saddle);
        const bb = px({ x: 0, y: 0 });
        const radius = round(WHEEL_RADIUS_MM * scale);

        return (
          <g key={item.accent} stroke={color} fill="none" strokeLinecap="round">
            <circle cx={rear.x} cy={rear.y} r={radius} strokeWidth="1.2" strokeOpacity="0.3" strokeDasharray="4 4" />
            <circle cx={front.x} cy={front.y} r={radius} strokeWidth="1.2" strokeOpacity="0.3" strokeDasharray="4 4" />
            <polyline
              points={[rear, stTop, htTop, htBot, bb, rear]
                .map((point) => `${point.x},${point.y}`)
                .join(' ')}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <line x1={htBot.x} y1={htBot.y} x2={front.x} y2={front.y} strokeWidth="2" />
            <line x1={stTop.x} y1={stTop.y} x2={saddle.x} y2={saddle.y} strokeWidth="2" strokeOpacity="0.8" />
            <line x1={saddle.x - 9} y1={saddle.y} x2={saddle.x + 9} y2={saddle.y} strokeWidth="2.6" strokeOpacity="0.8" />
            <circle cx={bb.x} cy={bb.y} r="3.2" fill={color} stroke="none" />
          </g>
        );
      })}
    </svg>
  );
}

export default BikeOverlaySvg;
