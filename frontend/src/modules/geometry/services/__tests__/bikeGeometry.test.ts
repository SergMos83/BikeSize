import { describe, expect, it } from 'vitest';
import {
  buildBikeShape,
  buildViewport,
  crankEndPoint,
  toPolyline,
} from '../bikeGeometry';

/** Distance between two millimetre points. */
const distance = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);

const roadShape = buildBikeShape({ stackMm: 555, reachMm: 385, discipline: 'road' });
const mtbShape = buildBikeShape({ stackMm: 610, reachMm: 450, discipline: 'mtb' });

describe('bikeGeometry — BB-anchored frame builder', () => {
  it('anchors the bottom bracket at the origin', () => {
    expect(roadShape.bb).toEqual({ x: 0, y: 0 });
  });

  it('keeps both wheels tangent to the ground plane', () => {
    for (const shape of [roadShape, mtbShape]) {
      expect(shape.rearAxle.y - shape.wheelRadiusMm).toBeCloseTo(shape.groundY, 1);
      expect(shape.frontAxle.y - shape.wheelRadiusMm).toBeCloseTo(shape.groundY, 1);
      expect(shape.rearAxle.y).toBe(shape.frontAxle.y);
    }
  });

  it('connects the chainstay to the rear axle and the fork to the front axle', () => {
    // Chainstay 410 mm (road) — the axle sits behind and above the BB.
    expect(distance(roadShape.bb, roadShape.rearAxle)).toBeCloseTo(410, 0);
    expect(roadShape.rearAxle.x).toBeLessThan(0);

    // Head tube bottom is forward of the BB, so the fork runs down-forward.
    expect(roadShape.htBot.x).toBeGreaterThan(roadShape.bb.x);
    expect(roadShape.frontAxle.x).toBeGreaterThan(roadShape.htBot.x);
    expect(roadShape.frontAxle.y).toBeLessThan(roadShape.htBot.y);
  });

  it('exposes stack / reach exactly at the head tube top', () => {
    expect(roadShape.htTop).toEqual({ x: 385, y: 555 });
    expect(mtbShape.htTop).toEqual({ x: 450, y: 610 });
  });

  it('separates drop bars from the flat MTB riser bar', () => {
    expect(roadShape.flatBar).toBe(false);
    expect(mtbShape.flatBar).toBe(true);
    // A drop bar hooks downwards below its own stem tip, a riser bar does not.
    expect(Math.min(...roadShape.handlebar.map((p) => p.y))).toBeLessThan(roadShape.stemTip.y);
    expect(Math.min(...mtbShape.handlebar.map((p) => p.y))).toBeGreaterThanOrEqual(mtbShape.stemTip.y);
  });

  it('projects every contour into the viewport without clipping', () => {
    const viewport = buildViewport([roadShape, mtbShape]);
    const points = [roadShape, mtbShape].flatMap((shape) => [
      viewport.project({ x: shape.rearAxle.x - shape.wheelRadiusMm, y: shape.groundY }),
      viewport.project({ x: shape.frontAxle.x + shape.wheelRadiusMm, y: shape.groundY }),
      viewport.project(shape.saddle),
      ...shape.handlebar.map(viewport.project),
    ]);

    for (const point of points) {
      expect(point.x).toBeGreaterThanOrEqual(0);
      expect(point.x).toBeLessThanOrEqual(viewport.width);
      expect(point.y).toBeGreaterThanOrEqual(0);
      expect(point.y).toBeLessThanOrEqual(viewport.height);
    }
  });

  it('reserves extra headroom so the lifted РИЧ line and its pill stay inside the viewBox', () => {
    const tight = buildViewport([roadShape]);
    const roomy = buildViewport([roadShape], { topPadding: 50 });

    // The reach line sits 24 px above the saddle, its 15 px pill 5 px higher.
    const pillTop = (viewport: ReturnType<typeof buildViewport>) =>
      viewport.project(roadShape.saddle).y - 24 - 5 - 15;

    expect(pillTop(roomy)).toBeGreaterThanOrEqual(4);
    // Without the extra headroom the same pill would clip the viewBox top.
    expect(pillTop(tight)).toBeLessThan(0);
  });

  it('draws the crank 30° down-forward from the bottom bracket', () => {
    const crank = crankEndPoint(172.5);
    expect(crank.x).toBeGreaterThan(0);
    expect(crank.y).toBeLessThan(0);
    expect(distance(crank, { x: 0, y: 0 })).toBeCloseTo(172.5, 1);
    expect(toPolyline([crank, crank])).toBe(`${crank.x},${crank.y} ${crank.x},${crank.y}`);
  });
});
