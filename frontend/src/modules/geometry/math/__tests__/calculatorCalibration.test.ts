/**
 * Research-backed recalibration of `calculateRiderFit` against modern 2024–2026
 * geometry and the 1,630-frame seed catalog.
 *
 * Locks three things: the real-world benchmark (185 cm / 87.5 cm inseam, gravel,
 * `Спорт`) inside `Stack 580–595 / Reach 387–400 / cranks 172.5`, the modern
 * short-crank ladder, and the `Баланс` targets of every discipline against real
 * catalog frames of the same rider height (backend match window ±18 mm).
 */
import { describe, expect, it } from 'vitest';
import aspect from '../../../../../../backend/seeds/aspect.json';
import bianchi from '../../../../../../backend/seeds/bianchi.json';
import cannondale from '../../../../../../backend/seeds/cannondale.json';
import cannondaleLegacy from '../../../../../../backend/seeds/cannondale_legacy.json';
import corratec from '../../../../../../backend/seeds/corratec.json';
import format from '../../../../../../backend/seeds/format.json';
import giant from '../../../../../../backend/seeds/giant.json';
import gt from '../../../../../../backend/seeds/gt.json';
import hagen from '../../../../../../backend/seeds/hagen.json';
import intense from '../../../../../../backend/seeds/intense.json';
import jamis from '../../../../../../backend/seeds/jamis.json';
import merida from '../../../../../../backend/seeds/merida.json';
import norco from '../../../../../../backend/seeds/norco.json';
import outleap from '../../../../../../backend/seeds/outleap.json';
import shulz from '../../../../../../backend/seeds/shulz.json';
import stinger from '../../../../../../backend/seeds/stinger.json';
import tsunami from '../../../../../../backend/seeds/tsunami.json';
import twitter from '../../../../../../backend/seeds/twitter.json';
import welt from '../../../../../../backend/seeds/welt.json';
import { calculateRiderFit } from '../calculator';
import { POSTURE_DELTAS, pickCrankLength } from '../fitStandards';
import type { Discipline, RiderProfile } from '../../types/geometry.types';

interface SeedRow {
  discipline: string;
  stack_mm: number;
  reach_mm: number;
  claimed_min_height_cm: number | null;
  claimed_max_height_cm: number | null;
}

const RAW = [
  aspect, bianchi, cannondale, cannondaleLegacy, corratec, format, giant, gt,
  hagen, intense, jamis, merida, norco, outleap, shulz, stinger, tsunami, twitter, welt,
];
const SEEDS = (RAW as unknown as SeedRow[][]).flat();
const DISCIPLINES: Discipline[] = ['road', 'gravel', 'mtb', 'city'];
const MATCH_WINDOW_MM = 18;

const BENCHMARK: RiderProfile = {
  discipline: 'gravel',
  heightCm: 185,
  inseamCm: 87.5,
  isInseamEstimated: false,
  posture: 'sport',
};

/** Real frames of one discipline whose claimed height window is centred on the rider. */
function cohort(discipline: Discipline, heightCm: number): SeedRow[] {
  return SEEDS.filter((row) => {
    if (row.discipline !== discipline) return false;
    if (row.claimed_min_height_cm === null || row.claimed_max_height_cm === null) return false;
    const centre = (row.claimed_min_height_cm + row.claimed_max_height_cm) / 2;
    return Math.abs(centre - heightCm) <= 4;
  });
}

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

describe('modern 2024–2026 crank ladder', () => {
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
        const rows = cohort(discipline, rider.heightCm);
        const fit = calculateRiderFit({ discipline, ...rider, isInseamEstimated: false });
        const matches = rows.filter(
          (row) =>
            Math.abs(row.stack_mm - fit.targetStackMm) <= MATCH_WINDOW_MM &&
            Math.abs(row.reach_mm - fit.targetReachMm) <= MATCH_WINDOW_MM,
        );

        expect(rows.length).toBeGreaterThanOrEqual(10);
        expect(matches.length).toBeGreaterThanOrEqual(5);
      });
    }
  }
});
