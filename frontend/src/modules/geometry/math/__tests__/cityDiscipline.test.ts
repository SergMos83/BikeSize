import { describe, expect, it } from 'vitest';
import { calculateRiderFit } from '../calculator';
import { estimateRiderHeight, heightFitsRange } from '../riderHeight';
import { DISCIPLINE_OPTIONS } from '../fitTerms';
import type { RiderProfile } from '../../types/geometry.types';

const CITY_PROFILE: RiderProfile = {
  discipline: 'city',
  heightCm: 175,
  inseamCm: 81,
  isInseamEstimated: false,
};

describe('city discipline — fit calculator', () => {
  it('exposes the «Город» segment with the four disciplines in display order', () => {
    expect(DISCIPLINE_OPTIONS.map((option) => option.id)).toEqual([
      'road',
      'gravel',
      'mtb',
      'city',
    ]);
    expect(DISCIPLINE_OPTIONS.find((option) => option.id === 'city')?.label).toBe('Город');
  });

  it('calibrates an upright flat-bar commuter target for a 175 / 81 rider', () => {
    const result = calculateRiderFit(CITY_PROFILE);
    expect(result.targetStackMm).toBe(583);
    expect(result.targetReachMm).toBe(405);
    expect(result.recommendedSizeLabel).toBe('M');
    expect(result.saddleHeightMm).toBe(716);
    expect(result.stemRangeMm).toEqual([70, 90]);
    expect(result.crankLengthMm).toBe(170);
  });

  it('keeps the city stack above gravel and the reach between gravel and MTB', () => {
    const city = calculateRiderFit(CITY_PROFILE);
    const gravel = calculateRiderFit({ ...CITY_PROFILE, discipline: 'gravel' });
    const mtb = calculateRiderFit({ ...CITY_PROFILE, discipline: 'mtb' });

    expect(city.targetStackMm).toBeGreaterThan(gravel.targetStackMm);
    expect(city.targetStackMm).toBeLessThan(mtb.targetStackMm);
    expect(city.targetReachMm).toBeGreaterThan(gravel.targetReachMm);
    expect(city.targetReachMm).toBeLessThan(mtb.targetReachMm);
  });
});

describe('city discipline — rider-height estimator', () => {
  it('recommends ~170–180 cm for a Giant Roam M (620 / 410 / 600)', () => {
    const range = estimateRiderHeight({
      discipline: 'city',
      stackMm: 620,
      reachMm: 410,
      ettMm: 600,
    });
    expect(range).toEqual({ minCm: 171, maxCm: 179 });
    expect(range.minCm).toBeGreaterThanOrEqual(170);
    expect(range.maxCm).toBeLessThanOrEqual(180);
    expect(heightFitsRange(range, 175)).toBe(true);
  });

  it('scales the window up the Roam ladder (S → XL)', () => {
    const small = estimateRiderHeight({
      discipline: 'city',
      stackMm: 606,
      reachMm: 404,
      ettMm: 590,
    });
    const xl = estimateRiderHeight({
      discipline: 'city',
      stackMm: 648,
      reachMm: 427,
      ettMm: 625,
    });
    expect(small.maxCm).toBeLessThan(180);
    expect(xl.minCm).toBeGreaterThan(180);
  });

  it('keeps a Giant Escape S hybrid near 169–173 cm', () => {
    const range = estimateRiderHeight({
      discipline: 'city',
      stackMm: 538,
      reachMm: 406,
      ettMm: 565,
    });
    expect(range.minCm).toBeGreaterThanOrEqual(164);
    expect(range.maxCm).toBeLessThanOrEqual(174);
  });
});
