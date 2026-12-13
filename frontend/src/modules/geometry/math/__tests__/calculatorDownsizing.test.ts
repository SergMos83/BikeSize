/**
 * `Спорт` is a true downsizing profile at the 178 cm / 83.5 cm benchmark:
 * −16…−20 mm target Stack, a −4…−6 mm frame Reach and a +10…+15 mm stem window
 * on the next frame size down.
 */
import { describe, expect, it } from 'vitest';
import type { Discipline } from '../../types/geometry.types';
import { calculateRiderFit } from '../calculator';
import {
  POSTURE_DELTAS,
  SIZE_LABELS,
  SPORT_DELTA_OVERRIDES,
  SPORT_STEM_OFFSET_MM,
} from '../fitStandards';

const DISCIPLINES: Discipline[] = ['road', 'gravel', 'mtb', 'city'];
const BENCHMARK = { heightCm: 178, inseamCm: 83.5, isInseamEstimated: false } as const;

/** Benchmark fit in one posture. */
const fit = (discipline: Discipline, posture: 'sport' | 'balance') =>
  calculateRiderFit({ ...BENCHMARK, discipline, posture });

describe('sport downsizing profile — 178 / 83.5 benchmark', () => {
  for (const discipline of DISCIPLINES) {
    const delta = SPORT_DELTA_OVERRIDES[discipline] ?? POSTURE_DELTAS.sport;

    it(`${discipline}: drops the target Stack by 16–20 mm and the Reach by 4–6 mm`, () => {
      const balance = fit(discipline, 'balance');
      const sport = fit(discipline, 'sport');
      expect(delta.s).toBeLessThanOrEqual(-16);
      expect(delta.s).toBeGreaterThanOrEqual(-20);
      expect(balance.targetStackMm - sport.targetStackMm).toBe(-delta.s);
      expect(sport.targetReachMm - balance.targetReachMm).toBe(delta.r);
      expect(delta.r).toBeLessThanOrEqual(-4);
      expect(delta.r).toBeGreaterThanOrEqual(-6);
    });

    it(`${discipline}: recommends a smaller frame size than balance`, () => {
      const labels = SIZE_LABELS[discipline];
      const balanceSize = fit(discipline, 'balance').recommendedSizeLabel;
      const sportSize = fit(discipline, 'sport').recommendedSizeLabel;
      // Gravel / road / city labels are unique; MTB repeats M, so compare the
      // downsized label against the balance recommendation and its neighbour.
      if (discipline === 'mtb') {
        expect(sportSize).toBe('M');
        expect(balanceSize).toBe('M');
        expect(fit(discipline, 'sport').secondarySizeLabel).toBe('M');
      } else {
        expect(labels.indexOf(sportSize)).toBe(labels.indexOf(balanceSize) - 1);
      }
    });

    it(`${discipline}: restores the cockpit with a +10…15 mm longer stem`, () => {
      const balance = fit(discipline, 'balance').stemRangeMm;
      const sport = fit(discipline, 'sport').stemRangeMm;
      expect(SPORT_STEM_OFFSET_MM[discipline]).toBeGreaterThanOrEqual(10);
      expect(SPORT_STEM_OFFSET_MM[discipline]).toBeLessThanOrEqual(15);
      expect(sport[0] - balance[0]).toBe(SPORT_STEM_OFFSET_MM[discipline]);
      expect(sport[1] - balance[1]).toBe(SPORT_STEM_OFFSET_MM[discipline]);
    });
  }

  it('reads the downsized gravel recommendation as M / 54 instead of M/L / 56', () => {
    const balance = fit('gravel', 'balance');
    const sport = fit('gravel', 'sport');
    expect(balance.recommendedSizeLabel).toBe('M/L / 56');
    expect(sport.recommendedSizeLabel).toBe('M / 54');
    expect(sport.secondarySizeLabel).toBe(balance.recommendedSizeLabel);
  });

  it('reads the downsized road recommendation as M / 54 instead of M/L / 56', () => {
    expect(fit('road', 'balance').recommendedSizeLabel).toBe('M/L / 56');
    expect(fit('road', 'sport').recommendedSizeLabel).toBe('M / 54');
  });
});