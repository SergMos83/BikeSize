import { roundMm, type Vec } from '../services/bikeGeometry';
import type { FrameNodes } from './frameNodes';

/** Vertical reference of the comparison overlay. */
export type FrameAlignment = 'ground' | 'bb';

/** Shift applied to every `y` so both tire bottoms rest on the common ground. */
export function alignmentShift(nodes: FrameNodes, mode: FrameAlignment): number {
  if (mode === 'bb') return 0;
  // Tire bottom = axle.y − wheelRadius; moving it to 0 keeps BB = bbDrop above.
  return roundMm(nodes.wheelRadiusMm - nodes.rearAxle.y);
}

const shiftPoint = (point: Vec, dy: number): Vec => ({
  x: point.x,
  y: roundMm(point.y + dy),
});

/**
 * Pure alignment post-processor of the solved frame.
 *
 * - `bb` keeps the bottom bracket at `(0, 0)` — a pure cockpit comparison.
 * - `ground` shifts the whole frame vertically so the tire bottoms touch the
 *   shared ground line `y = 0`, which makes the real BB height / pedal-strike
 *   clearance visible and never leaves a wheel floating in mid-air.
 */
export function alignFrameNodes(nodes: FrameNodes, mode: FrameAlignment = 'ground'): FrameNodes {
  const dy = alignmentShift(nodes, mode);
  if (dy === 0) return nodes;

  return {
    ...nodes,
    bb: shiftPoint(nodes.bb, dy),
    htTop: shiftPoint(nodes.htTop, dy),
    htBot: shiftPoint(nodes.htBot, dy),
    stTop: shiftPoint(nodes.stTop, dy),
    seatMastTop: nodes.seatMastTop ? shiftPoint(nodes.seatMastTop, dy) : null,
    rearAxle: shiftPoint(nodes.rearAxle, dy),
    frontAxle: shiftPoint(nodes.frontAxle, dy),
    groundY: roundMm(nodes.groundY + dy),
  };
}

/** Aligns a list of contours in one pass. */
export function alignFrameNodesList(
  nodesList: readonly FrameNodes[],
  mode: FrameAlignment = 'ground',
): FrameNodes[] {
  return nodesList.map((nodes) => alignFrameNodes(nodes, mode));
}
