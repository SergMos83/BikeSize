import { describe, expect, it } from 'vitest';
import { computeFrameNodes, type FrameNodeSource } from '../frameNodes';
import { alignFrameNodes, alignFrameNodesList, alignmentShift } from '../frameAlignment';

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
  wheelSize: 28,
};

const RADIUS_28 = (28 * 25.4) / 2;

describe('frame alignment — По земле / По каретке', () => {
  it('По каретке keeps BB = (0, 0) for both frames', () => {
    const a = computeFrameNodes({ ...BASE, bbDropMm: 69 });
    const b = computeFrameNodes({ ...BASE, bbDropMm: 80 });
    const alignedA = alignFrameNodes(a, 'bb');
    const alignedB = alignFrameNodes(b, 'bb');

    expect(alignedA.bb).toEqual({ x: 0, y: 0 });
    expect(alignedB.bb).toEqual({ x: 0, y: 0 });
    expect(alignmentShift(a, 'bb')).toBe(0);
    // The axles keep their real BB drop and may sit on different ground lines.
    expect(alignedA.rearAxle.y).toBeCloseTo(69, 1);
    expect(alignedB.rearAxle.y).toBeCloseTo(80, 1);
    expect(alignedA.groundY).toBeCloseTo(69 - RADIUS_28, 1);
    expect(alignedB.groundY).toBeCloseTo(80 - RADIUS_28, 1);
  });

  it('По земле rests both tire bottoms on y = 0 despite different bb drop', () => {
    const a = alignFrameNodes(computeFrameNodes({ ...BASE, bbDropMm: 69 }), 'ground');
    const b = alignFrameNodes(computeFrameNodes({ ...BASE, bbDropMm: 80 }), 'ground');

    expect(a.rearAxle.y - a.wheelRadiusMm).toBeCloseTo(0, 1);
    expect(a.frontAxle.y - a.wheelRadiusMm).toBeCloseTo(0, 1);
    expect(b.rearAxle.y - b.wheelRadiusMm).toBeCloseTo(0, 1);
    expect(b.frontAxle.y - b.wheelRadiusMm).toBeCloseTo(0, 1);
    expect(a.groundY).toBeCloseTo(0, 1);
    expect(b.groundY).toBeCloseTo(0, 1);
  });

  it('По земле shows the real BB height difference (80 mm drop sits lower)', () => {
    const a = alignFrameNodes(computeFrameNodes({ ...BASE, bbDropMm: 69 }), 'ground');
    const b = alignFrameNodes(computeFrameNodes({ ...BASE, bbDropMm: 80 }), 'ground');

    expect(a.bb.y).toBeCloseTo(RADIUS_28 - 69, 1);
    expect(b.bb.y).toBeCloseTo(RADIUS_28 - 80, 1);
    expect(b.bb.y).toBeLessThan(a.bb.y);
    expect(a.bb.y - b.bb.y).toBeCloseTo(11, 1);
  });

  it('shifts every joint vertically and never touches x', () => {
    const nodes = computeFrameNodes({ ...BASE, bbDropMm: 69 });
    const aligned = alignFrameNodes(nodes, 'ground');
    const dy = alignmentShift(nodes, 'ground');

    expect(dy).toBeCloseTo(RADIUS_28 - 69, 1);
    expect(aligned.htTop.x).toBe(nodes.htTop.x);
    expect(aligned.htTop.y).toBeCloseTo(nodes.htTop.y + dy, 1);
    expect(aligned.htBot.y).toBeCloseTo(nodes.htBot.y + dy, 1);
    expect(aligned.stTop.y).toBeCloseTo(nodes.stTop.y + dy, 1);
    expect(aligned.rearAxle.x).toBe(nodes.rearAxle.x);
    expect(aligned.frontAxle.x).toBe(nodes.frontAxle.x);
    expect(aligned.wheelRadiusMm).toBe(nodes.wheelRadiusMm);
  });

  it('moves an ISP seatmast stub together with the frame', () => {
    const nodes = computeFrameNodes({ ...BASE, bbDropMm: 70, seatTubeLengthMm: 740 });
    expect(nodes.seatMastTop).not.toBeNull();
    const aligned = alignFrameNodes(nodes, 'ground');
    expect(aligned.seatMastTop?.y).toBeCloseTo((nodes.seatMastTop?.y ?? 0) + alignmentShift(nodes, 'ground'), 1);
  });

  it('aligns a list of contours with the default ground mode', () => {
    const list = alignFrameNodesList([
      computeFrameNodes({ ...BASE, bbDropMm: 69 }),
      computeFrameNodes({ ...BASE, bbDropMm: 80 }),
    ]);
    for (const nodes of list) {
      expect(nodes.groundY).toBeCloseTo(0, 1);
      expect(nodes.rearAxle.y - nodes.wheelRadiusMm).toBeCloseTo(0, 1);
    }
  });
});
