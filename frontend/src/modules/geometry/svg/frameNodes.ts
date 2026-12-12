/**
 * Real-geometry frame node solver.
 *
 * Pure millimetre math anchored at the bottom bracket `BB = (0, 0)` with `+y`
 * up; the renderer's viewport flips that into SVG `+y` down. The drawing faces
 * **left**, so a forward offset is negative `x` and `htTop = (-reach, stack)`.
 * Every optional DB field has a realistic per-discipline fallback.
 */
import type { Discipline } from '../types/geometry.types';
import { roundMm, type Vec } from '../services/bikeGeometry';
import { deriveFrontCenterMm, frontCenterHorizontalMm } from '../services/contourMath';
import { frameDefaults, resolveWheelRadius } from './frameDefaults';

/** Fields the solver reads; `CatalogFrame` is assignable to it. */
export interface FrameNodeSource {
  discipline: Discipline;
  stackMm: number;
  reachMm: number;
  ettMm?: number | null;
  htaDeg?: number | null;
  staDeg?: number | null;
  headTubeLengthMm?: number | null;
  seatTubeLengthMm?: number | null;
  chainstayMm?: number | null;
  bbDropMm?: number | null;
  frontCenterMm?: number | null;
  wheelbaseMm?: number | null;
  wheelSize?: number | null;
}

/** Solved frame joints, millimetres with the BB at the origin. */
export interface FrameNodes {
  bb: Vec;
  htTop: Vec;
  htBot: Vec;
  stTop: Vec;
  /** ISP seatmast stub above the clamped top-tube junction, `null` otherwise. */
  seatMastTop: Vec | null;
  rearAxle: Vec;
  frontAxle: Vec;
  wheelRadiusMm: number;
  groundY: number;
  headTubeAngleDeg: number;
  seatTubeAngleDeg: number;
  chainstayMm: number;
  bbDropMm: number;
  wheelbaseMm: number;
  frontCenterMm: number;
}

/** Integrated seatmasts never rise above the real top tube. */
const ISP_TOP_RATIO = 0.94;
/** Small rounding guard before a seat tube counts as an ISP mast. */
const ISP_MIN_EXCESS_MM = 1;

const toRad = (deg: number): number => (deg * Math.PI) / 180;

const positive = (value?: number | null): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;

/** Non-negative values are valid (a race frame may have a zero BB drop). */
const nonNegative = (value?: number | null): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;

/** Solves every tube joint of one catalogue frame. */
export function computeFrameNodes(frame: FrameNodeSource): FrameNodes {
  const defaults = frameDefaults(frame.discipline);
  const htaDeg = frame.htaDeg ?? defaults.htaDeg;
  const staDeg = frame.staDeg ?? defaults.staDeg;
  const htaRad = toRad(htaDeg);
  const staRad = toRad(staDeg);

  const stackMm = frame.stackMm;
  const htTop: Vec = { x: roundMm(-frame.reachMm), y: roundMm(stackMm) };

  // Head tube length along the steering axis: down and forward from `htTop`.
  const headTubeMm = positive(frame.headTubeLengthMm) ?? defaults.headTubeMm;
  const htBot: Vec = {
    x: roundMm(htTop.x - headTubeMm * Math.cos(htaRad)),
    y: roundMm(htTop.y - headTubeMm * Math.sin(htaRad)),
  };

  // Seat tube top: along the STA from the BB, or projected from `ett` when the
  // real seat tube length is unknown (ETT is measured from the head tube top).
  const seatTubeMm = positive(frame.seatTubeLengthMm);
  const ettMm = positive(frame.ettMm);
  let stTop: Vec;
  let seatMastTop: Vec | null = null;
  if (seatTubeMm !== null) {
    const raw: Vec = {
      x: roundMm(Math.cos(staRad) * seatTubeMm),
      y: roundMm(Math.sin(staRad) * seatTubeMm),
    };
    // Integrated seatmasts (Giant TCR / Propel Advanced SL, 680–800 mm) are
    // measured to the mast tip, not to the top-tube junction. Clamp the junction
    // to the real top-tube height so a tall mast never tilts the top tube up.
    const ettSeatY =
      ettMm !== null && ettMm > frame.reachMm ? (htTop.x + ettMm) * Math.tan(staRad) : null;
    const clampY = Math.min(stackMm * ISP_TOP_RATIO, ettSeatY ?? Number.POSITIVE_INFINITY);
    if (raw.y > clampY + ISP_MIN_EXCESS_MM) {
      stTop = { x: roundMm(clampY / Math.tan(staRad)), y: roundMm(clampY) };
      seatMastTop = raw;
    } else {
      stTop = raw;
    }
  } else if (ettMm !== null) {
    const seatX = htTop.x + ettMm;
    stTop = { x: roundMm(seatX), y: roundMm(seatX * Math.tan(staRad)) };
  } else {
    stTop = {
      x: roundMm((Math.cos(staRad) * (stackMm + 30)) / Math.sin(staRad)),
      y: roundMm(stackMm + 30),
    };
  }

  // Both axles sit `bbDropMm` above the BB, wheels tangent to the ground.
  const bbDropMm = nonNegative(frame.bbDropMm) ?? defaults.bbDropMm;
  const chainstayMm = positive(frame.chainstayMm) ?? defaults.chainstayMm;
  const wheelbaseMm = positive(frame.wheelbaseMm) ?? defaults.wheelbaseMm;
  const rearAxle: Vec = {
    x: roundMm(Math.sqrt(Math.max(chainstayMm ** 2 - bbDropMm ** 2, 1))),
    y: roundMm(bbDropMm),
  };
  // Prefer the published front centre; derive it from WB / CS / BB drop when the
  // DB row is null, so the front axle and fork land on the real wheelbase.
  const frontCenterMm =
    positive(frame.frontCenterMm) ??
    deriveFrontCenterMm(wheelbaseMm, chainstayMm, bbDropMm) ??
    wheelbaseMm - rearAxle.x;
  const frontHorizontalMm = frontCenterHorizontalMm(frontCenterMm, bbDropMm);
  const frontAxle: Vec = {
    x: roundMm(-frontHorizontalMm),
    y: rearAxle.y,
  };

  const wheelRadiusMm = resolveWheelRadius(frame.discipline, frame.wheelSize);

  return {
    bb: { x: 0, y: 0 },
    htTop,
    htBot,
    stTop,
    seatMastTop,
    rearAxle,
    frontAxle,
    wheelRadiusMm,
    groundY: roundMm(bbDropMm - wheelRadiusMm),
    headTubeAngleDeg: htaDeg,
    seatTubeAngleDeg: staDeg,
    chainstayMm: roundMm(chainstayMm),
    bbDropMm: roundMm(bbDropMm),
    wheelbaseMm: roundMm(wheelbaseMm),
    frontCenterMm: roundMm(frontCenterMm),
  };
}
