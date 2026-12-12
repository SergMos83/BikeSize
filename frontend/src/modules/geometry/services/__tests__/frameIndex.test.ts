import { describe, expect, it } from 'vitest';
import { buildFamilies, filterFamilies, type FitTargets } from '../frameIndex';
import type { CatalogFrame } from '../../types/geometry.types';

const frame = (over: Partial<CatalogFrame>): CatalogFrame => ({
  id: 'giant-revolt-s',
  brand: 'Giant',
  model: 'Revolt',
  discipline: 'gravel',
  sizeLabel: 'S',
  stackMm: 570,
  reachMm: 381,
  ettMm: 550,
  seatTubeLengthMm: 450,
  claimedMinHeightCm: null,
  claimedMaxHeightCm: null,
  staDeg: null,
  htaDeg: null,
  isCurrentMarket: true,
  modelYear: 2026,
  ...over,
});

const families = buildFamilies([
  frame({}),
  frame({
    id: 'giant-revolt-advanced-m',
    model: 'Revolt Advanced',
    sizeLabel: 'M',
    stackMm: 585,
    reachMm: 387,
    ettMm: 565,
    seatTubeLengthMm: 480,
  }),
]);

const targets: FitTargets = { stackMm: 585, reachMm: 387, heightCm: 178 };

describe('filterFamilies — «Под мой рост» uses the shared height estimator', () => {
  it('drops a tall-stack S frame for a 178 cm rider even when stack/reach match', () => {
    const visible = filterFamilies(families, 'mine', targets);
    expect(visible.map((family) => family.model)).toEqual(['Revolt Advanced']);
  });

  it('keeps the legacy stack/reach window when rider height is unknown', () => {
    const visible = filterFamilies(families, 'mine', { stackMm: 585, reachMm: 387 });
    expect(visible).toHaveLength(2);
  });
});
