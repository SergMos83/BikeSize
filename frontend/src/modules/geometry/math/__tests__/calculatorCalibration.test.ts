/**
 * Research-backed recalibration of `calculateRiderFit` against modern 2025–2026
 * geometry and the 1,630-frame seed catalog.
 *
 * Locks five things: the real-world benchmark (185 cm / 87.5 cm inseam, gravel,
 * `Спорт`) inside `Stack 580–595 / Reach 387–400 / cranks 172.5`, the modern
 * short-crank ladder, the discipline-specific stem windows, the STA effective
 * reach compensation and the `Баланс` targets of every discipline against real
 * current-market catalog frames of the same rider height (backend match window
 * ±18 mm). Archive rows (`is_current_market === false`) are ignored.
 */
import { describe, expect, it } from 'vitest';
import { calculateRiderFit } from '../calculator';
import {
  POSTURE_DELTAS,
  effectiveTargetReachMm,
  pickCrankLength,
  staReachOffsetMm,
} from '../fitStandards';
import type { Discipline, RiderProfile } from '../../types/geometry.types';
import { heightCohort } from './seedFixtures';

const DISCIPLINES: Discipline[] = ['road', 'gravel', 'mtb', 'city'];
const MATCH_WINDOW_MM = 18;
/** The current-market-only city pool is the smallest, so 6 rows / 3 matches is the floor. */
const MIN_COHORT_ROWS = 6;
const MIN_COHORT_MATCHES = 3;

const BENCHMARK: RiderProfile = {
  discipline: 'gravel',
  heightCm: 185,
  inseamCm: 87.5,
  isInseamEstimated: false,
  posture: 'sport',
};

describe('real-world benchmark — 185 / 87.5 gravel sport', () => {
  it('lands in the modern race-gravel window with 172.5 mm cranks and L / 56', () => {
    const fit = calculateRiderFit(BENCHMARK);
    expect(fit.targetStackMm).toBeGreaterThanOrEqual(580);
    expect(fit.targetStackMm).toBeLessThanOrEqual(595);
    expect(fit.targetReachMm).toBeGreaterThanOrEqual(387);
    expect(fit.targetReachMm).toBeLessThanOrEqual(400);
    expect(fit.crankLengthMm).toBe(172.5);
    expect(fit.recommendedSizeLabel).toBe('L / 56');
  });

  it('keeps balance inside the spec window and posture shifts realistic', () => {
    const balance = calculateRiderFit({ ...BENCHMARK, posture: 'balance' });
    const sport = calculateRiderFit({ ...BENCHMARK, posture: 'sport' });
    const comfort = calculateRiderFit({ ...BENCHMARK, posture: 'comfort' });

    expect(balance.targetStackMm).toBeGreaterThanOrEqual(596);
    expect(balance.targetStackMm).toBeLessThanOrEqual(603);
    expect(balance.targetReachMm).toBeGreaterThanOrEqual(382);
    expect(balance.targetReachMm).toBeLessThanOrEqual(388);

    expect(balance.targetStackMm - sport.targetStackMm).toBeGreaterThanOrEqual(13);
    expect(balance.targetStackMm - sport.targetStackMm).toBeLessThanOrEqual(17);
    expect(sport.targetReachMm - balance.targetReachMm).toBeGreaterThanOrEqual(8);
    expect(sport.targetReachMm - balance.targetReachMm).toBeLessThanOrEqual(11);
    expect(comfort.targetStackMm - balance.targetStackMm).toBeGreaterThanOrEqual(14);
    expect(comfort.targetStackMm - balance.targetStackMm).toBeLessThanOrEqual(18);
    expect(balance.targetReachMm - comfort.targetReachMm).toBeGreaterThanOrEqual(8);
    expect(balance.targetReachMm - comfort.targetReachMm).toBeLessThanOrEqual(11);

    expect(POSTURE_DELTAS.sport).toEqual({ s: -14, r: 10 });
    expect(POSTURE_DELTAS.comfort).toEqual({ s: 15, r: -9 });
  });
});

describe('discipline-specific 2025–2026 stem windows', () => {
  const rider = { heightCm: 185, inseamCm: 87.5, isInseamEstimated: false } as const;

  it('gravel 185 / 87.5 gets the modern 65–85 mm window', () => {
    const fit = calculateRiderFit({ ...rider, discipline: 'gravel', posture: 'sport' });
    expect(fit.stemRangeMm).toEqual([65, 85]);
  });

  it('MTB gets 45–65 mm and road keeps 90–110 mm', () => {
    expect(calculateRiderFit({ ...rider, discipline: 'mtb' }).stemRangeMm).toEqual([45, 65]);
    expect(calculateRiderFit({ ...rider, discipline: 'road' }).stemRangeMm).toEqual([90, 110]);
  });

  it('scales the window up the XS–XL grid', () => {
    const xsRoad = calculateRiderFit({ discipline: 'road', heightCm: 158, inseamCm: 73, isInseamEstimated: false });
    const xlMtb = calculateRiderFit({ discipline: 'mtb', heightCm: 196, inseamCm: 93, isInseamEstimated: false });
    expect(xsRoad.stemRangeMm).toEqual([80, 100]);
    expect(xlMtb.stemRangeMm).toEqual([50, 70]);
  });
});

describe('STA effective-reach compensation', () => {
  it('adds +4.5 mm for a 76.5° seat tube', () => {
    expect(staReachOffsetMm(76.5)).toBeCloseTo(4.5, 5);
    expect(effectiveTargetReachMm(395, 76.5)).toBeCloseTo(399.5, 5);
  });

  it('keeps the 73.5° baseline and clamps slack / steep extremes', () => {
    expect(staReachOffsetMm(73.5)).toBe(0);
    expect(staReachOffsetMm(null)).toBe(0);
    expect(staReachOffsetMm(68)).toBe(-5);
    expect(staReachOffsetMm(81)).toBe(8);
  });
});

describe('modern short-crank ladder', () => {
  const CASES = [
    { heightCm: 162, inseamCm: 74, crank: 165 },
    { heightCm: 175, inseamCm: 81, crank: 170 },
    { heightCm: 185, inseamCm: 87.5, crank: 172.5 },
    { heightCm: 191, inseamCm: 90, crank: 175 },
  ] as const;

  for (const { heightCm, inseamCm, crank } of CASES) {
    it(`${heightCm} cm / ${inseamCm} cm inseam -> ${crank} mm`, () => {
      const fit = calculateRiderFit({
        discipline: 'road',
        heightCm,
        inseamCm,
        isInseamEstimated: false,
      });
      expect(fit.crankLengthMm).toBe(crank);
      expect(pickCrankLength(inseamCm)).toBe(crank);
    });
  }

  it('never returns 175 mm inside the 82.5–88.5 cm band', () => {
    expect(pickCrankLength(82.5)).toBe(172.5);
    expect(pickCrankLength(88.5)).toBe(172.5);
    expect(pickCrankLength(88.6)).toBe(175);
    expect(pickCrankLength(75.4)).toBe(165);
    expect(pickCrankLength(75.5)).toBe(170);
  });
});

describe('balance targets align with real catalog frames', () => {
  const RIDERS = [
    { heightCm: 160, inseamCm: 73 },
    { heightCm: 170, inseamCm: 79 },
    { heightCm: 178, inseamCm: 83 },
    { heightCm: 185, inseamCm: 87.5 },
    { heightCm: 192, inseamCm: 91 },
  ];

  for (const rider of RIDERS) {
    for (const discipline of DISCIPLINES) {
      it(`${discipline} ${rider.heightCm}/${rider.inseamCm} fits the ±18 mm catalog window`, () => {
        const rows = heightCohort(discipline, rider.heightCm);
        const fit = calculateRiderFit({ discipline, ...rider, isInseamEstimated: false });
        const matches = rows.filter(
          (row) =>
            Math.abs(row.stack_mm - fit.targetStackMm) <= MATCH_WINDOW_MM &&
            Math.abs(row.reach_mm - fit.targetReachMm) <= MATCH_WINDOW_MM,
        );

        expect(rows.length).toBeGreaterThanOrEqual(MIN_COHORT_ROWS);
        expect(matches.length).toBeGreaterThanOrEqual(MIN_COHORT_MATCHES);
      });
    }
  }
});
