/**
 * Millimetre-space marker shapes of the geometry reference diagram.
 *
 * Pure builders: each callout key maps to a dimension line (stack, reach,
 * chainstay, wheelbase, BB drop, fork rake, trail, tube lengths) or to an angle
 * arc (head / seat tube). Screen projection and SVG paths live in
 * `geometryGuideCallouts.ts`.
 */
import type { CatalogFrame } from '../types/geometry.types';
import type { Vec } from '../services/bikeGeometry';
import type { FrameNodes } from '../svg/frameNodes';
import { guideValue, type GuideKey } from './geometryGuideMarkers';

export type GuideShape =
  | { kind: 'line'; a: Vec; b: Vec; at: Vec }
  | { kind: 'arc'; center: Vec; radiusMm: number; dirA: Vec; dirB: Vec; at: Vec };

const rad = (deg: number): number => (deg * Math.PI) / 180;

const at = (x: number, y: number): Vec => ({ x, y });

/** Catalogue field first, solver fallback for the derived angles / contours. */
export function guideShapeValue(
  frame: CatalogFrame,
  nodes: FrameNodes,
  key: GuideKey,
): number | null {
  const stored = guideValue(frame, key);
  if (stored !== null) return stored;
  switch (key) {
    case 'head_tube_angle':
      return nodes.headTubeAngleDeg;
    case 'seat_tube_angle':
      return nodes.seatTubeAngleDeg;
    case 'chainstay_mm':
      return nodes.chainstayMm;
    case 'wheelbase_mm':
      return nodes.wheelbaseMm;
    case 'bb_drop_mm':
      return nodes.bbDropMm;
    default:
      return null;
  }
}

/**
 * Shape of one measurement in the drawing's millimetre space.
 * The drawing faces left, so the front wheel has the smallest `x`.
 */
export function guideShape(key: GuideKey, n: FrameNodes): GuideShape {
  const htA = rad(n.headTubeAngleDeg);
  const stA = rad(n.seatTubeAngleDeg);
  /** Steering-axis `x` at the axle height / the ground (fork rake and trail). */
  const axisX = (y: number): number => n.htTop.x - Math.cos(htA) * ((n.htTop.y - y) / Math.sin(htA));

  switch (key) {
    case 'stack_mm':
      return { kind: 'line', a: at(n.htTop.x, 0), b: n.htTop, at: at(n.htTop.x - 34, n.htTop.y / 2) };
    case 'reach_mm':
      return { kind: 'line', a: at(0, n.htTop.y), b: n.htTop, at: at(n.htTop.x / 2, n.htTop.y + 20) };
    case 'ett_mm':
      return {
        kind: 'line',
        a: n.htTop,
        b: n.stTop,
        at: at((n.htTop.x + n.stTop.x) / 2, (n.htTop.y + n.stTop.y) / 2 + 26),
      };
    case 'head_tube_angle':
      return {
        kind: 'arc',
        center: n.htBot,
        radiusMm: 36,
        dirA: at(Math.cos(htA), Math.sin(htA)),
        dirB: at(1, 0),
        at: at(n.htBot.x - 42, n.htBot.y + 26),
      };
    case 'seat_tube_angle':
      return {
        kind: 'arc',
        center: n.bb,
        radiusMm: 40,
        dirA: at(Math.cos(stA), Math.sin(stA)),
        dirB: at(1, 0),
        at: at(34, 16),
      };
    case 'head_tube_mm':
      return {
        kind: 'line',
        a: n.htTop,
        b: n.htBot,
        at: at(n.htTop.x - 20, (n.htTop.y + n.htBot.y) / 2),
      };
    case 'seat_tube_mm':
      return {
        kind: 'line',
        a: n.bb,
        b: n.stTop,
        at: at(n.stTop.x * 0.5 + 18, n.stTop.y * 0.5),
      };
    case 'chainstay_mm':
      return {
        kind: 'line',
        a: n.bb,
        b: n.rearAxle,
        at: at(n.rearAxle.x / 2, n.rearAxle.y / 2 - 16),
      };
    case 'wheelbase_mm':
      return {
        kind: 'line',
        a: at(n.frontAxle.x, n.groundY - 16),
        b: at(n.rearAxle.x, n.groundY - 16),
        at: at((n.frontAxle.x + n.rearAxle.x) / 2, n.groundY - 28),
      };
    case 'bb_drop_mm':
      return { kind: 'line', a: n.bb, b: at(0, n.rearAxle.y), at: at(24, n.rearAxle.y / 2) };
    case 'fork_rake_mm':
      return {
        kind: 'line',
        a: at(axisX(n.frontAxle.y), n.frontAxle.y),
        b: n.frontAxle,
        at: at(n.frontAxle.x + 14, n.frontAxle.y - 20),
      };
    case 'trail_mm':
      return {
        kind: 'line',
        a: at(axisX(n.groundY), n.groundY),
        b: at(n.frontAxle.x, n.groundY),
        at: at(n.frontAxle.x + 16, n.groundY - 16),
      };
  }
}
