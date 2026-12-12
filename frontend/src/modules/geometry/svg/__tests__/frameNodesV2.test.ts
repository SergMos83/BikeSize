import { describe, expect, it } from 'vitest';
import { computeFrameNodes, type FrameNodeSource } from '../frameNodes';
import { geometryValue } from '../../services/geometryFields';
import { toCatalogFrame } from '../../services/mappers';
import type { CatalogFrame } from '../../types/geometry.types';

const toRad = (deg: number): number => (deg * Math.PI) / 180;
const distance = (a: { x: number; y: number }, b: { x: number; y: number }): number =>
  Math.hypot(a.x - b.x, a.y - b.y);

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
  frontCenterMm: null,
};

/** Giant Propel Advanced SL M: ISP mast 740 mm on a 545 mm stack. */
const PROPEL_M: FrameNodeSource = {
  ...BASE,
  stackMm: 545,
  reachMm: 388,
  ettMm: 550,
  seatTubeLengthMm: 740,
};

const catalogFrame = (over: Partial<CatalogFrame> = {}): CatalogFrame => ({
  id: 'frame-1',
  brand: 'Giant',
  model: 'Roam',
  discipline: 'city',
  sizeLabel: 'M',
  stackMm: 620,
  reachMm: 410,
  ettMm: 600,
  claimedMinHeightCm: null,
  claimedMaxHeightCm: null,
  staDeg: null,
  htaDeg: null,
  wheelbaseMm: 1098,
  chainstayMm: 450,
  bbDropMm: 60,
  frontCenterMm: null,
  isCurrentMarket: true,
  modelYear: 2026,
  ...over,
});

describe('computeFrameNodes — schema v2.0 ISP protection', () => {
  it('clamps the top-tube junction below the head tube top for a 740 mm seatmast', () => {
    const nodes = computeFrameNodes(PROPEL_M);
    expect(nodes.seatMastTop).not.toBeNull();
    // Junction stays at the real top-tube height (<= 94 % of stack)…
    expect(nodes.stTop.y).toBeCloseTo(545 * 0.94, 1);
    expect(nodes.stTop.y).toBeLessThan(nodes.htTop.y);
    // …and the mast stub is the only part that reaches the 740 mm tip.
    expect(nodes.seatMastTop?.y).toBeCloseTo(740 * Math.sin(toRad(73.5)), 1);
    expect(distance(nodes.bb, nodes.stTop)).toBeLessThan(740);
  });

  it('does not distort the seat tube of a normal frame', () => {
    const nodes = computeFrameNodes(BASE);
    expect(nodes.seatMastTop).toBeNull();
    expect(distance(nodes.bb, nodes.stTop)).toBeCloseTo(520, 1);
    expect(nodes.stTop.y).toBeLessThanOrEqual(nodes.htTop.y);
  });
});

describe('computeFrameNodes — front_center_mm fallback', () => {
  it('derives the front centre from wheelbase, chainstay and BB drop', () => {
    const nodes = computeFrameNodes(BASE);
    const expected = Math.sqrt((990 - Math.sqrt(410 ** 2 - 70 ** 2)) ** 2 + 70 ** 2);
    expect(nodes.frontCenterMm).toBeCloseTo(expected, 1);
    // The front axle keeps the real wheelbase: x = -(WB − rear horizontal).
    expect(nodes.frontAxle.x).toBeCloseTo(nodes.rearAxle.x - 990, 1);
  });

  it('prefers an explicit front_center_mm when the DB publishes it', () => {
    const nodes = computeFrameNodes({ ...BASE, frontCenterMm: 610 });
    expect(nodes.frontCenterMm).toBe(610);
    expect(nodes.frontAxle.x).toBeCloseTo(-Math.sqrt(610 ** 2 - 70 ** 2), 1);
  });
});

describe('schema v2.0 contour fields reach the catalogue contracts', () => {
  it('maps the exact API field names into CatalogFrame', () => {
    const frame = toCatalogFrame({
      id: 'roam-m',
      brand: 'Giant',
      model: 'Roam',
      discipline: 'city',
      size_label: 'M',
      stack_mm: 620,
      reach_mm: 410,
      ett_mm: 600,
      seat_tube_mm: 460,
      head_tube_mm: 195,
      chainstay_mm: 450,
      bb_drop_mm: 60,
      fork_rake_mm: 45,
      front_center_mm: 655,
      trail_mm: 76,
    });
    expect(frame.seatTubeLengthMm).toBe(460);
    expect(frame.headTubeLengthMm).toBe(195);
    expect(frame.chainstayMm).toBe(450);
    expect(frame.bbDropMm).toBe(60);
    expect(frame.forkRakeMm).toBe(45);
    expect(frame.frontCenterMm).toBe(655);
    expect(frame.trailMm).toBe(76);
  });

  it('displays the derived front centre when the DB row is null', () => {
    expect(geometryValue(catalogFrame(), 'frontCenterMm')).toBeCloseTo(654.8, 1);
    expect(geometryValue(catalogFrame({ frontCenterMm: 660 }), 'frontCenterMm')).toBe(660);
  });
});
