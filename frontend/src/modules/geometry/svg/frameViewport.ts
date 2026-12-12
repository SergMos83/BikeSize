/**
 * Auto-fit projection of one or two solved frames.
 *
 * The bounding box covers both complete wheels, the ground line and the tallest
 * frame joint, so the overlay never clips; the extra top padding is reserved
 * for the `СТЭК · РИЧ` pills.
 */
import { roundMm, type Vec } from '../services/bikeGeometry';
import type { FrameNodes } from './frameNodes';

export interface FrameViewport {
  width: number;
  height: number;
  project: (point: Vec) => Vec;
}

export interface FrameViewportOptions {
  maxWidth?: number;
  maxHeight?: number;
  padding?: number;
  topPadding?: number;
}

export function buildFrameViewport(
  nodesList: FrameNodes[],
  options: FrameViewportOptions = {},
): FrameViewport {
  const maxWidth = options.maxWidth ?? 420;
  const maxHeight = options.maxHeight ?? 250;
  const padding = options.padding ?? 8;
  const topPadding = options.topPadding ?? 34;

  const xs: number[] = [];
  const ys: number[] = [];
  for (const nodes of nodesList) {
    // The drawing faces left: the front wheel is the leftmost element.
    xs.push(nodes.frontAxle.x - nodes.wheelRadiusMm, nodes.rearAxle.x + nodes.wheelRadiusMm);
    ys.push(nodes.groundY, nodes.htTop.y, nodes.htBot.y, nodes.stTop.y);
    if (nodes.seatMastTop) ys.push(nodes.seatMastTop.y);
  }

  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys) + 6;
  const scale = Math.min(
    maxWidth / Math.max(maxX - minX, 1),
    Math.max(maxHeight - (topPadding - padding), 40) / Math.max(maxY - minY, 1),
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
