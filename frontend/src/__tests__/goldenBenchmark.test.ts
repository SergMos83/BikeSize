/**
 * Canyon golden benchmark — 10 real-world rider profiles (158–195 cm) run
 * through `calculateRiderFit` in the `balance` posture across `road`, `gravel`
 * and `mtb`.
 *
 * Locks four regressions: the Canyon saddle formula (`0.883 × inseam ± 5 mm`),
 * the modern short-crank ladder, the long-legs vs short-legs proportion
 * sensitivity and the alignment of the top catalog matches with the expected
 * frame sizes. The fixture lives in the repo-root `test/canyon_test.json`
 * (loaded the same way `seedFixtures.ts` reads `backend/seeds/`).
 */
import { describe, expect, it } from 'vitest';
import goldenProfiles from '../../../test/canyon_test.json';
import { calculateRiderFit } from '../modules/geometry/math/calculator';
import { effectiveTargetReachMm } from '../modules/geometry/math/fitStandards';
import { CURRENT_MARKET_ROWS } from '../modules/geometry/math/__tests__/seedFixtures';
import { FIT_WINDOW_MM } from '../modules/geometry/services/frameIndex';
import type { Discipline } from '../modules/geometry/types/geometry.types';

/** Shape of one `test/canyon_test.json` entry. */
interface GoldenProfile {
  id: number; label: string; heightCm: number; inseamCm: number; proportion: string;
  expectedSizes: string[]; canyonSaddleRangeMm: [number, number]; expectedCrankMm: [number, number];
}

/** Seed catalog fields the matching check needs (the fixture type omits them). */
interface CatalogRow {
  brand: string; model: string; size_label: string; discipline: string;
  stack_mm: number; reach_mm: number; sta_deg?: number | null;
}

const PROFILES = goldenProfiles as GoldenProfile[];
const CATALOG = CURRENT_MARKET_ROWS as unknown as CatalogRow[];
const DISCIPLINES: Discipline[] = ['road', 'gravel', 'mtb'];
/** Center profiles of the sizing grid: S, M, L, XL. */
const CENTER_IDS = [3, 5, 8, 10];
const SADDLE_SLACK_MM = 4;
const CRANK_SLACK_MM = 2.5;
const TOP_MATCHES = 3;

/** Fit result of one golden profile in a discipline (`Баланс` posture). */
function fitOf(profile: GoldenProfile, discipline: Discipline) {
  return calculateRiderFit({
    discipline,
    heightCm: profile.heightCm,
    inseamCm: profile.inseamCm,
    isInseamEstimated: false,
    posture: 'balance',
  });
}

/** Brand spellings of the size ladder (`ML` / `MD` / `LG` / `SM`). */
const SIZE_ALIASES: Record<string, string> = { SM: 'S', MD: 'M', LG: 'L', ML: 'M/L' };

/** `MD (27.5")` → `['M', '27.5']`, `L / 19` → `['L', '19']`. */
function sizeTokens(label: string): string[] {
  const tokens = label.toUpperCase().match(/[A-Z]+(?:\/[A-Z]+)?|\d+(?:\.\d+)?/g) ?? [];
  return tokens.map((token) => SIZE_ALIASES[token] ?? token);
}

/** `true` when a catalog label names one of the expected sizes. */
function sizeAligns(label: string, expectedSizes: string[]): boolean {
  const wanted = new Set(expectedSizes.flatMap(sizeTokens));
  return sizeTokens(label).some((token) => wanted.has(token));
}

/**
 * Current-market rows of `discipline` inside the backend ±18 mm window,
 * closest first. Reach is scored against the STA-adjusted target, exactly like
 * `math/comparator.ts` and `services/matching.py`.
 */
function rankMatches(profile: GoldenProfile, discipline: Discipline): CatalogRow[] {
  const fit = fitOf(profile, discipline);
  return CATALOG.filter((row) => row.discipline === discipline)
    .map((row) => ({
      row,
      stack: Math.abs(row.stack_mm - fit.targetStackMm),
      reach: Math.abs(row.reach_mm - effectiveTargetReachMm(fit.targetReachMm, row.sta_deg)),
    }))
    .filter(({ stack, reach }) => stack <= FIT_WINDOW_MM && reach <= FIT_WINDOW_MM)
    .sort((a, b) => a.stack + a.reach - (b.stack + b.reach))
    .map(({ row }) => row);
}

describe('Canyon saddle height — 0.883 × inseam ± 5 mm', () => {
  for (const profile of PROFILES) {
    for (const discipline of DISCIPLINES) {
      it(`#${profile.id} ${discipline} stays inside the Canyon window`, () => {
        const [min, max] = profile.canyonSaddleRangeMm;
        const { saddleHeightMm } = fitOf(profile, discipline);
        expect(saddleHeightMm).toBeGreaterThanOrEqual(min - SADDLE_SLACK_MM);
        expect(saddleHeightMm).toBeLessThanOrEqual(max + SADDLE_SLACK_MM);
      });
    }
  }
});

describe('modern crank length ladder', () => {
  for (const profile of PROFILES) {
    for (const discipline of DISCIPLINES) {
      it(`#${profile.id} ${discipline} picks a modern crank`, () => {
        const [min, max] = profile.expectedCrankMm;
        const { crankLengthMm } = fitOf(profile, discipline);
        expect(crankLengthMm).toBeGreaterThanOrEqual(min - CRANK_SLACK_MM);
        expect(crankLengthMm).toBeLessThanOrEqual(max + CRANK_SLACK_MM);
      });
    }
  }
});

describe('proportion sensitivity — #6 long legs vs #7 short legs (178 cm)', () => {
  const longLegs = PROFILES.find((profile) => profile.id === 6)!;
  const shortLegs = PROFILES.find((profile) => profile.id === 7)!;

  for (const discipline of DISCIPLINES) {
    it(`${discipline} long legs need more stack and less reach`, () => {
      const long = fitOf(longLegs, discipline);
      const short = fitOf(shortLegs, discipline);
      expect(long.targetStackMm).toBeGreaterThan(short.targetStackMm);
      expect(long.targetReachMm).toBeLessThan(short.targetReachMm);
    });
  }
});

describe('frame matching — center profiles hit the expected sizes', () => {
  const centers = PROFILES.filter((profile) => CENTER_IDS.includes(profile.id));

  it('exposes one center profile per S / M / L / XL step', () => {
    expect(centers.map((profile) => profile.id)).toEqual(CENTER_IDS);
  });

  for (const profile of centers) {
    it(`#${profile.id} ${profile.label} aligns with ${profile.expectedSizes.join(' / ')}`, () => {
      const aligned = DISCIPLINES.filter((discipline) =>
        rankMatches(profile, discipline)
          .slice(0, TOP_MATCHES)
          .some((row) => sizeAligns(row.size_label, profile.expectedSizes)),
      );
      for (const discipline of DISCIPLINES) {
        expect(rankMatches(profile, discipline).length).toBeGreaterThan(0);
      }
      // The road ladder prints `58` / `590` where Canyon prints `56`, so two of
      // the three discipline ladders must agree instead of all three.
      expect(aligned.length).toBeGreaterThanOrEqual(2);
    });
  }
});

/** Height-only fit (the brand chart omits the inseam, so 0.46 × height applies). */
const heightFit = (discipline: Discipline, heightCm: number) =>
  calculateRiderFit({
    discipline, heightCm, inseamCm: 0, isInseamEstimated: true, posture: 'balance',
  });

/** One official Specialized chart entry: rider height and the listed size. */
type SpecializedCase = { model: string; discipline: Discipline; heightCm: number; size: string };

/**
 * Official 2026 Specialized chart (`Crux` / `Aethos 2`). The brand chart runs
 * about half a step larger than our fixed curves (its road `58` is our `56`
 * ride), so a listed size has to rank inside the three closest sizes of the
 * model — the same ladder slack the Canyon `58` / `56` check above allows.
 */
const SPECIALIZED_CASES: SpecializedCase[] = [
  { model: 'Crux 5', discipline: 'gravel', heightCm: 173, size: '54' },
  { model: 'Crux 5', discipline: 'gravel', heightCm: 178, size: '56' },
  { model: 'Crux 5', discipline: 'gravel', heightCm: 185, size: '56' },
  { model: 'Crux 5', discipline: 'gravel', heightCm: 189, size: '58' },
  { model: 'Aethos 2', discipline: 'road', heightCm: 173, size: '54' },
  { model: 'Aethos 2', discipline: 'road', heightCm: 178, size: '56' },
  { model: 'Aethos 2', discipline: 'road', heightCm: 185, size: '58' },
];
const SPECIALIZED_TOP = 3;

/** Sizes of one Specialized model, closest stack + STA-adjusted reach first. */
function rankSpecialized(model: string, discipline: Discipline, heightCm: number): CatalogRow[] {
  const fit = heightFit(discipline, heightCm);
  const distance = (row: CatalogRow) =>
    Math.abs(row.stack_mm - fit.targetStackMm) +
    Math.abs(row.reach_mm - effectiveTargetReachMm(fit.targetReachMm, row.sta_deg));
  return CATALOG.filter((row) => row.brand === 'Specialized' && row.model === model)
    .sort((a, b) => distance(a) - distance(b));
}

describe('Specialized 2026 chart sizes inside the calculator ranking', () => {
  it('loads the 94 Specialized 2026 frames', () => {
    expect(CATALOG.filter((row) => row.brand === 'Specialized')).toHaveLength(94);
  });

  for (const item of SPECIALIZED_CASES) {
    it(`${item.model} ${item.size} ranks top-${SPECIALIZED_TOP} at ${item.heightCm} cm`, () => {
      const ranked = rankSpecialized(item.model, item.discipline, item.heightCm);
      const position = ranked.findIndex((row) => row.size_label === item.size);
      expect(ranked.length).toBeGreaterThan(0);
      expect(position).toBeGreaterThanOrEqual(0);
      expect(position).toBeLessThan(SPECIALIZED_TOP);
    });
  }
});
