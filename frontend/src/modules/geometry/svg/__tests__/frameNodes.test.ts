import { describe, expect, it } from 'vitest';
import { computeFrameNodes, type FrameNodeSource } from '../frameNodes';

const BASE: FrameNodeSource = {
  discipline: 'road',
  stackMm: 560,
  reachMm: 390,
  ettMm: 545,
  htaDeg: 73,
  staDeg: 73.5,
  headTubeLengthMm: 150,
  seatTubeLengthMm: 520,
  chainstayMm: 410,
  wheelbaseMm: 990,
  bbDropMm: 70,
};

const toRad = (deg: number): number => (deg * Math.PI) / 180;
const distance = (a: { x: number; y: number }, b: { x: number; y: number }): number =>
  Math.hypot(a.x - b.x, a.y - b.y);

describe('computeFrameNodes — real geometry solver', () => {
  it('anchors the bottom bracket at (0, 0) and puts the head tube top at (-reach, stack)', () => {
    const nodes = computeFrameNodes(BASE);
    expect(nodes.bb).toEqual({ x: 0, y: 0 });
    expect(nodes.htTop).toEqual({ x: -390, y: 560 });
  });

  it('derives the head tube bottom from HTA and the real head tube length', () => {
    const nodes = computeFrameNodes(BASE);
    expect(distance(nodes.htTop, nodes.htBot)).toBeCloseTo(150, 1);
    expect(nodes.htBot.x).toBeCloseTo(-390 - 150 * Math.cos(toRad(73)), 1);
    expect(nodes.htBot.y).toBeCloseTo(560 - 150 * Math.sin(toRad(73)), 1);
    // The drawing faces left: the head tube bottom is ahead of (smaller x) the top.
    expect(nodes.htBot.x).toBeLessThan(nodes.htTop.x);
  });

  it('places the seat tube top along the real STA and seat tube length', () => {
    const nodes = computeFrameNodes(BASE);
    expect(distance(nodes.bb, nodes.stTop)).toBeCloseTo(520, 1);
    expect(Math.atan2(nodes.stTop.y, nodes.stTop.x) * (180 / Math.PI)).toBeCloseTo(73.5, 1);
  });

  it('positions both axles from bb_drop, chainstay and wheelbase', () => {
    const nodes = computeFrameNodes(BASE);
    expect(nodes.rearAxle.y).toBeCloseTo(70, 1);
    expect(distance(nodes.bb, nodes.rearAxle)).toBeCloseTo(410, 1);
    expect(nodes.rearAxle.x).toBeCloseTo(Math.sqrt(410 ** 2 - 70 ** 2), 1);
    expect(nodes.frontAxle.y).toBeCloseTo(70, 1);
    expect(nodes.frontAxle.x).toBeCloseTo(nodes.rearAxle.x - 990, 1);
    expect(nodes.wheelbaseMm).toBe(990);
  });

  it('keeps the wheels tangent to the shared ground line', () => {
    const nodes = computeFrameNodes(BASE);
    expect(nodes.wheelRadiusMm).toBe(350);
    expect(nodes.groundY).toBeCloseTo(70 - 350, 1);
    expect(nodes.rearAxle.y - nodes.wheelRadiusMm).toBeCloseTo(nodes.groundY, 1);
    expect(nodes.frontAxle.y - nodes.wheelRadiusMm).toBeCloseTo(nodes.groundY, 1);
  });

  it('projections the seat tube top from ETT when the seat tube length is null', () => {
    const nodes = computeFrameNodes({
      ...BASE,
      seatTubeLengthMm: null,
      headTubeLengthMm: null,
      htaDeg: null,
      staDeg: null,
    });
    // Fallback HTA 73° → 150 mm head tube.
    expect(distance(nodes.htTop, nodes.htBot)).toBeCloseTo(150, 1);
    // ETT is horizontal: stTop.x = -reach + ett, height follows the fallback STA.
    expect(nodes.stTop.x).toBeCloseTo(-390 + 545, 1);
    expect(nodes.stTop.y).toBeCloseTo(155 * Math.tan(toRad(73.5)), 1);
  });

  it('falls back to discipline defaults for every missing axle field', () => {
    const nodes = computeFrameNodes({
      discipline: 'mtb',
      stackMm: 610,
      reachMm: 450,
      ettMm: null,
      htaDeg: null,
      staDeg: null,
      headTubeLengthMm: null,
      seatTubeLengthMm: null,
      chainstayMm: null,
      bbDropMm: null,
      wheelbaseMm: null,
    });
    expect(nodes.headTubeAngleDeg).toBe(66);
    expect(nodes.seatTubeAngleDeg).toBe(75);
    expect(nodes.bbDropMm).toBe(60);
    expect(distance(nodes.bb, nodes.rearAxle)).toBeCloseTo(435, 1);
    expect(nodes.frontAxle.x).toBeCloseTo(nodes.rearAxle.x - 1160, 1);
    // Seat tube fallback keeps the stack + 30 mm top.
    expect(nodes.stTop.y).toBeCloseTo(640, 1);
    expect(nodes.wheelRadiusMm).toBe(368);
  });

  it('uses the catalogue wheel size (inches) when it is known', () => {
    const nodes = computeFrameNodes({ ...BASE, wheelSize: 29 });
    expect(nodes.wheelRadiusMm).toBeCloseTo(368.3, 1);
    expect(nodes.groundY).toBeCloseTo(70 - 368.3, 1);
  });
});
