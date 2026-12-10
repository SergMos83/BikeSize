/**
 * Accurate side-view frame geometry shared by every bike drawing.
 *
 * Everything is computed in **millimetres with the bottom bracket at `(0, 0)`**
 * and `+y` pointing up. The builder is pure: the single-result blueprint
 * (`BikeSvgVisualizer`) and the dual overlay (`BikeOverlaySvg`) feed the same
 * shapes into their own projections, so both drawings are always consistent.
 */
import type { Discipline } from '../types/geometry.types';

/** Point in millimetres (BB-centred, `+y` up). */
export interface Vec {
  x: number;
  y: number;
}

/** Per-discipline reference numbers (mm / degrees). */
interface DisciplineSpec {
  wheelRadiusMm: number;
  bbDropMm: number;
  chainstayMm: number;
  wheelbaseMm: number;
  headTubeMm: number;
  htaDeg: number;
  staDeg: number;
  stemRiseMm: number;
  stemLengthMm: number;
  flatBar: boolean;
}

/** 700c wheels are 350 mm radius, 29" MTB wheels 368 mm; BB drop per class. */
const SPECS: Record<Discipline, DisciplineSpec> = {
  road: {
    wheelRadiusMm: 350,
    bbDropMm: 70,
    chainstayMm: 410,
    wheelbaseMm: 995,
    headTubeMm: 150,
    htaDeg: 73,
    staDeg: 73.5,
    stemRiseMm: 30,
    stemLengthMm: 100,
    flatBar: false,
  },
  gravel: {
    wheelRadiusMm: 352,
    bbDropMm: 72,
    chainstayMm: 425,
    wheelbaseMm: 1035,
    headTubeMm: 160,
    htaDeg: 71,
    staDeg: 73.5,
    stemRiseMm: 34,
    stemLengthMm: 90,
    flatBar: false,
  },
  mtb: {
    wheelRadiusMm: 368,
    bbDropMm: 60,
    chainstayMm: 435,
    wheelbaseMm: 1160,
    headTubeMm: 110,
    htaDeg: 66,
    staDeg: 75,
    stemRiseMm: 26,
    stemLengthMm: 60,
    flatBar: true,
  },
};

/** Input of `buildBikeShape`. */
export interface BikeShapeInput {
  stackMm: number;
  reachMm: number;
  discipline: Discipline;
  /** Saddle top above the BB; defaults to the seat tube top + seat post. */
  saddleHeightMm?: number;
}

/** One complete frame drawing, in millimetres. */
export interface BikeShape {
  bb: Vec;
  rearAxle: Vec;
  frontAxle: Vec;
  stTop: Vec;
  htTop: Vec;
  htBot: Vec;
  saddle: Vec;
  stemTip: Vec;
  /** Handlebar profile (drop-bar hook or flat riser), as a polyline. */
  handlebar: Vec[];
  wheelRadiusMm: number;
  groundY: number;
  flatBar: boolean;
}

const toRad = (deg: number): number => (deg * Math.PI) / 180;

/** Rounded to 0.1 mm — keeps the generated SVG markup small. */
export const roundMm = (value: number): number => Math.round(value * 10) / 10;

/** Builds the full side-view shape of one frame anchored at `BB (0, 0)`. */
export function buildBikeShape({
  stackMm,
  reachMm,
  discipline,
  saddleHeightMm,
}: BikeShapeInput): BikeShape {
  const spec = SPECS[discipline];
  const htaRad = toRad(spec.htaDeg);
  const staRad = toRad(spec.staDeg);

  // Axles sit `bbDropMm` above the BB, so both wheels are tangent to the ground.
  const axleY = spec.bbDropMm;
  const rearAxle: Vec = {
    x: roundMm(-Math.sqrt(Math.max(spec.chainstayMm ** 2 - spec.bbDropMm ** 2, 1))),
    y: axleY,
  };
  const frontAxle: Vec = { x: roundMm(spec.wheelbaseMm + rearAxle.x), y: axleY };

  const htTop: Vec = { x: roundMm(reachMm), y: roundMm(stackMm) };
  const htBot: Vec = {
    x: roundMm(reachMm + spec.headTubeMm * Math.cos(htaRad)),
    y: roundMm(stackMm - spec.headTubeMm * Math.sin(htaRad)),
  };

  // Seat tube top: ~30 mm above the stack, measured along the seat angle.
  const seatTubeMm = (stackMm + 30) / Math.sin(staRad);
  const stTop: Vec = {
    x: roundMm(-Math.cos(staRad) * seatTubeMm),
    y: roundMm(Math.sin(staRad) * seatTubeMm),
  };
  const saddleAlongSeat = saddleHeightMm ?? seatTubeMm + 170;
  const saddle: Vec = {
    x: roundMm(-Math.cos(staRad) * saddleAlongSeat),
    y: roundMm(Math.sin(staRad) * saddleAlongSeat),
  };

  const stemTip: Vec = {
    x: roundMm(reachMm + spec.stemLengthMm),
    y: roundMm(stackMm + spec.stemRiseMm),
  };

  const handlebar: Vec[] = spec.flatBar
    ? // Flat riser bar from the side: short sweep away from the stem tip.
      [
        stemTip,
        { x: roundMm(stemTip.x + 34), y: roundMm(stemTip.y + 8) },
        { x: roundMm(stemTip.x + 92), y: roundMm(stemTip.y + 8) },
      ]
    : // Drop bar: forward sweep, then the hook down and back.
      [
        stemTip,
        { x: roundMm(stemTip.x + 46), y: roundMm(stemTip.y + 4) },
        { x: roundMm(stemTip.x + 58), y: roundMm(stemTip.y - 42) },
        { x: roundMm(stemTip.x + 42), y: roundMm(stemTip.y - 82) },
      ];

  return {
    bb: { x: 0, y: 0 },
    rearAxle,
    frontAxle,
    stTop,
    htTop,
    htBot,
    saddle,
    stemTip,
    handlebar,
    wheelRadiusMm: spec.wheelRadiusMm,
    groundY: roundMm(spec.bbDropMm - spec.wheelRadiusMm),
    flatBar: spec.flatBar,
  };
}

/** Screen projection of one or more shapes. */
export interface Viewport {
  width: number;
  height: number;
  project: (point: Vec) => Vec;
}

/**
 * Fits every shape into `maxWidth × maxHeight` and returns the projection.
 *
 * The bounding box covers both wheels, the ground line, the saddle and the
 * handlebar, so nothing is ever clipped and the wheels always sit on the ground.
 */
export function buildViewport(
  shapes: BikeShape[],
  options: { maxWidth?: number; maxHeight?: number; padding?: number; topPadding?: number } = {},
): Viewport {
  const maxWidth = options.maxWidth ?? 420;
  const maxHeight = options.maxHeight ?? 250;
  const padding = options.padding ?? 8;
  // Extra headroom above the drawing: keeps the `РИЧ` pill inside the viewBox.
  const topPadding = options.topPadding ?? padding;

  const xs: number[] = [];
  const ys: number[] = [];
  for (const shape of shapes) {
    xs.push(shape.rearAxle.x - shape.wheelRadiusMm, shape.frontAxle.x + shape.wheelRadiusMm);
    ys.push(shape.groundY, shape.stTop.y, shape.saddle.y);
    for (const point of shape.handlebar) ys.push(point.y);
  }

  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const maxY = Math.max(...ys) + 6;
  const minY = Math.min(...ys);
  const scale = Math.min(
    maxWidth / (maxX - minX),
    Math.max(maxHeight - (topPadding - padding), 40) / (maxY - minY),
  );

  return {
    width: roundMm((maxX - minX) * scale + padding * 2),
    height: roundMm((maxY - minY) * scale + padding + topPadding),
    project: (point: Vec) => ({
      x: roundMm(padding + (point.x - minX) * scale),
      y: roundMm(topPadding + (maxY - point.y) * scale),
    }),
  };
}

/** Crank arm: 30° down-forward from the BB, in millimetres. */
export function crankEndPoint(crankLengthMm: number): Vec {
  const angle = toRad(30);
  return {
    x: roundMm(Math.cos(angle) * crankLengthMm),
    y: roundMm(-Math.sin(angle) * crankLengthMm),
  };
}

/** `x,y` polyline string of already projected points. */
export function toPolyline(points: Vec[]): string {
  return points.map((point) => `${point.x},${point.y}`).join(' ');
}
