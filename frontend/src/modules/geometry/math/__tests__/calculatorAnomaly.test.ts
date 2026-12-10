import { describe, it, expect } from 'vitest';
import { calculateRiderFit } from '../calculator';
import type { RiderProfile } from '../../types/geometry.types';

/**
 * T29 easter egg: extreme body proportions are calculated normally but flagged
 * with `isAnomaly` / `ANOMALY_PROPORTIONS` so the backend can keep B2B demand
 * analytics clean (`is_anomaly = True`).
 */
const base: RiderProfile = {
  discipline: 'road',
  heightCm: 180,
  inseamCm: 84,
  isInseamEstimated: false,
};

describe('extreme proportions — Velomutant / Slenderman easter egg', () => {
  it('keeps ordinary proportions clean', () => {
    const result = calculateRiderFit(base);
    expect(result.isAnomaly).toBe(false);
    expect(result.warnings).not.toContain('ANOMALY_PROPORTIONS');
  });

  it('flags an inseam above 55% of the height', () => {
    const result = calculateRiderFit({ ...base, inseamCm: 100 });
    expect(result.isAnomaly).toBe(true);
    expect(result.warnings).toContain('ANOMALY_PROPORTIONS');
  });

  it('flags an inseam below 38% of the height', () => {
    const result = calculateRiderFit({ ...base, inseamCm: 68 });
    expect(result.isAnomaly).toBe(true);
    expect(result.warnings).toContain('ANOMALY_PROPORTIONS');
  });

  it('flags an arm span more than 25 cm away from the height', () => {
    expect(calculateRiderFit({ ...base, armSpanCm: 206 }).isAnomaly).toBe(true);
    expect(calculateRiderFit({ ...base, armSpanCm: 154 }).isAnomaly).toBe(true);
    // A 25 cm difference is still a legal (if extreme) rider.
    expect(calculateRiderFit({ ...base, armSpanCm: 205 }).isAnomaly).toBe(false);
  });

  it('keeps the 55% / 38% boundaries inside the normal range', () => {
    expect(calculateRiderFit({ ...base, inseamCm: 99 }).isAnomaly).toBe(false);
    expect(calculateRiderFit({ ...base, inseamCm: 69 }).isAnomaly).toBe(false);
  });

  it('never flags the estimated-inseam fallback (46% of height)', () => {
    const result = calculateRiderFit({ ...base, inseamCm: 0, isInseamEstimated: true });
    expect(result.isAnomaly).toBe(false);
  });
});
