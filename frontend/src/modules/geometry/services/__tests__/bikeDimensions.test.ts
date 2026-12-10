import { describe, expect, it } from 'vitest';
import {
  arrowHeadPath,
  buildDimensionLines,
  DEFAULT_REACH_LIFT_MM,
} from '../bikeDimensions';
import { buildBikeShape } from '../bikeGeometry';

const roadShape = buildBikeShape({ stackMm: 555, reachMm: 385, discipline: 'road' });

describe('bikeDimensions — СТЭК / РИЧ blueprint lines', () => {
  it('rises vertically from the bottom bracket centre up to the header level', () => {
    const dims = buildDimensionLines(roadShape);
    expect(dims.stack.from).toEqual({ x: 0, y: 0 });
    expect(dims.stack.to).toEqual({ x: 0, y: 555 });
    expect(dims.stack.to.x).toBe(dims.stack.from.x);
  });

  it('lifts the horizontal РИЧ line above the top tube and the saddle', () => {
    const dims = buildDimensionLines(roadShape, { reachLiftMm: 120 });

    // Higher than every drawn point — never inside the front triangle.
    expect(dims.reachDimY).toBeGreaterThan(roadShape.saddle.y);
    expect(dims.reachDimY).toBeGreaterThan(roadShape.htTop.y);
    expect(dims.reachDimY).toBeCloseTo(dims.topY + 120, 5);
    // The leg runs horizontally between the BB axis and the head tube top.
    expect(dims.reach.from.x).toBe(0);
    expect(dims.reach.to.x).toBe(roadShape.htTop.x);
    expect(dims.reach.from.y).toBe(dims.reachDimY);
    expect(dims.reach.to.y).toBe(dims.reachDimY);
  });

  it('draws two vertical extension guides up to the lifted level', () => {
    const dims = buildDimensionLines(roadShape, { reachLiftMm: 120 });
    const [bbGuide, headGuide] = dims.extensions;

    // The BB guide continues the bold СТЭК axis up to the lift.
    expect(bbGuide.from).toEqual(dims.stack.to);
    expect(bbGuide.to).toEqual({ x: 0, y: dims.reachDimY });
    // The head guide starts exactly at the head tube top centre.
    expect(headGuide.from).toEqual(roadShape.htTop);
    expect(headGuide.to).toEqual({ x: roadShape.htTop.x, y: dims.reachDimY });
    for (const guide of dims.extensions) expect(guide.from.x).toBe(guide.to.x);
  });

  it('keeps the 90° corner at the header level and defaults to a small lift', () => {
    const dims = buildDimensionLines(roadShape);
    expect(dims.corner.y).toBe(roadShape.htTop.y);
    expect(dims.reachDimY).toBeCloseTo(dims.topY + DEFAULT_REACH_LIFT_MM, 5);
    expect(dims.stack.to).toEqual(dims.corner);
  });

  it('builds a symmetric arrowhead pointing along the given direction', () => {
    expect(arrowHeadPath({ x: 10, y: 20 }, { x: 0, y: -1 }, 4)).toBe('M 12.4 24 L 10 20 L 7.6 24');
    // Unnormalised directions are normalised before the head is built.
    expect(arrowHeadPath({ x: 10, y: 20 }, { x: 0, y: -5 }, 4)).toBe('M 12.4 24 L 10 20 L 7.6 24');
  });
});
