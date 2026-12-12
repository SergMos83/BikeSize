import { describe, it, expect } from 'vitest';
import { calculateRiderFit } from '../calculator';
import type { RiderProfile } from '../../types/geometry.types';

interface ReferenceCase {
  id: string;
  description: string;
  input: RiderProfile;
  expected: {
    size: string;
    secondarySize?: string;
    stackRange: [number, number];
    reachRange: [number, number];
    crankLengthMm: 165 | 170 | 172.5 | 175;
    toeOverlapRisk?: boolean;
    warnings?: string[];
  };
}

export const REFERENCE_PROFILES: ReferenceCase[] = [
  // --- 1-3: Standard anthropometric profiles ---
  {
    id: '01_road_average_male',
    description: 'Average road rider (178 cm, 83 cm inseam, medium flexibility)',
    input: { discipline: 'road', heightCm: 178, inseamCm: 83, isInseamEstimated: false, flexibility: 'medium' },
    expected: { size: 'M / 54', stackRange: [552, 566], reachRange: [385, 399], crankLengthMm: 172.5 },
  },
  {
    id: '02_gravel_average_male',
    description: 'Average gravel rider (180 cm, 84 cm inseam) — higher stack, shorter reach than road',
    input: { discipline: 'gravel', heightCm: 180, inseamCm: 84, isInseamEstimated: false, flexibility: 'medium' },
    expected: { size: 'M/L / 56', stackRange: [577, 591], reachRange: [374, 388], crankLengthMm: 172.5 },
  },
  {
    id: '03_mtb_average_male',
    description: 'XC / trail MTB (176 cm, 81 cm inseam) — long reach, high stable stack',
    input: { discipline: 'mtb', heightCm: 176, inseamCm: 81, isInseamEstimated: false },
    expected: { size: 'M', stackRange: [603, 617], reachRange: [446, 460], crankLengthMm: 170 },
  },

  // --- 4-5: Short and tall riders (inside the grid) ---
  {
    id: '04_road_petite_female',
    description: 'Petite road rider (158 cm, 73 cm inseam, EU 37) — toe overlap risk',
    input: { discipline: 'road', heightCm: 158, inseamCm: 73, isInseamEstimated: false, shoeSizeEu: 37 },
    expected: { size: 'XXS / 47', stackRange: [505, 519], reachRange: [366, 380], crankLengthMm: 165, toeOverlapRisk: true },
  },
  {
    id: '05_mtb_tall_rider',
    description: 'Tall MTB rider (196 cm, 93 cm inseam, EU 46)',
    input: { discipline: 'mtb', heightCm: 196, inseamCm: 93, isInseamEstimated: false, shoeSizeEu: 46 },
    expected: { size: 'XL', stackRange: [634, 648], reachRange: [496, 510], crankLengthMm: 175 },
  },

  // --- 6-7: Extreme heights (< 150 cm and > 205 cm) ---
  {
    id: '06_extreme_short',
    description: 'Below minimum height threshold (146 cm, 67 cm inseam)',
    input: { discipline: 'gravel', heightCm: 146, inseamCm: 67, isInseamEstimated: false },
    expected: { size: 'XXXS', stackRange: [492, 506], reachRange: [332, 346], crankLengthMm: 165, warnings: ['EXTREME_HEIGHT'] },
  },
  {
    id: '07_extreme_tall',
    description: 'Above maximum height threshold (208 cm, 99 cm inseam)',
    input: { discipline: 'road', heightCm: 208, inseamCm: 99, isInseamEstimated: false },
    expected: { size: 'XXL / 62+', stackRange: [628, 642], reachRange: [411, 425], crankLengthMm: 175, warnings: ['EXTREME_HEIGHT'] },
  },

  // --- 8-9: Body disproportions (reach priority) ---
  {
    id: '08_disproportion_long_torso',
    description: 'Short legs, long torso (182 cm, 78 cm inseam) — stack M vs reach XL conflict',
    input: { discipline: 'road', heightCm: 182, inseamCm: 78, isInseamEstimated: false },
    expected: {
      size: 'L / 56',
      stackRange: [529, 543],
      reachRange: [401, 415],
      crankLengthMm: 170,
      warnings: ['DISPROPORTION_REACH_PRIORITY'],
    },
  },
  {
    id: '09_disproportion_long_legs',
    description: 'Long legs, short torso (174 cm, 86 cm inseam) — tall stack with compact reach',
    input: { discipline: 'gravel', heightCm: 174, inseamCm: 86, isInseamEstimated: false },
    expected: {
      size: 'M / 54',
      stackRange: [587, 601],
      reachRange: [354, 368],
      crankLengthMm: 172.5,
      warnings: ['DISPROPORTION_REACH_PRIORITY'],
    },
  },

  // --- 10: Size boundary ("between sizes") ---
  {
    id: '10_between_sizes_gravel',
    description: 'Boundary parameters between M/L and L (178.5 cm, 83.5 cm inseam)',
    input: { discipline: 'gravel', heightCm: 178.5, inseamCm: 83.5, isInseamEstimated: false },
    expected: {
      size: 'M/L / 56',
      secondarySize: 'L / 56',
      stackRange: [574, 588],
      reachRange: [372, 386],
      crankLengthMm: 172.5,
    },
  },

  // --- 11-13: Pro mode (flexibility, arm span, shoe size) ---
  {
    id: '11_pro_high_flexibility_ape_index',
    description: 'Aggressive racer: palms on the floor + positive ape index (+6 cm)',
    input: {
      discipline: 'road',
      heightCm: 180,
      inseamCm: 84,
      isInseamEstimated: false,
      armSpanCm: 186,
      flexibility: 'high',
    },
    expected: { size: 'L / 56', stackRange: [545, 559], reachRange: [397, 411], crankLengthMm: 172.5 },
  },
  {
    id: '12_pro_low_flexibility',
    description: 'Low flexibility (cannot reach the floor) — higher stack, shorter reach',
    input: {
      discipline: 'road',
      heightCm: 180,
      inseamCm: 84,
      isInseamEstimated: false,
      flexibility: 'low',
    },
    expected: { size: 'M/L / 56', stackRange: [569, 583], reachRange: [379, 393], crankLengthMm: 172.5 },
  },
  {
    id: '13_pro_big_foot_toe_overlap',
    description: 'Petite gravel rider with big feet (168 cm, 77 cm inseam, EU 44) — toe overlap risk',
    input: {
      discipline: 'gravel',
      heightCm: 168,
      inseamCm: 77,
      isInseamEstimated: false,
      shoeSizeEu: 44,
    },
    expected: { size: 'S / 51', stackRange: [542, 556], reachRange: [362, 376], crankLengthMm: 170, toeOverlapRisk: true },
  },

  // --- 14-15: Unknown inseam (auto-estimated at 46% of height) ---
  {
    id: '14_unknown_inseam_mtb',
    description: '"I do not know my inseam" checkbox (175 cm -> estimated 80.5 cm)',
    input: { discipline: 'mtb', heightCm: 175, inseamCm: 0, isInseamEstimated: true },
    expected: { size: 'M', stackRange: [602, 616], reachRange: [443, 457], crankLengthMm: 170, warnings: ['ESTIMATED_INSEAM'] },
  },
  {
    id: '15_unknown_inseam_road',
    description: '"I do not know my inseam" checkbox on road (185 cm -> estimated 85.1 cm)',
    input: { discipline: 'road', heightCm: 185, inseamCm: 0, isInseamEstimated: true },
    expected: { size: 'L / 56', stackRange: [562, 576], reachRange: [394, 408], crankLengthMm: 172.5, warnings: ['ESTIMATED_INSEAM'] },
  },
];

describe('posture and flexibility stay independent', () => {
  const base: RiderProfile = {
    discipline: 'road',
    heightCm: 178,
    inseamCm: 83,
    isInseamEstimated: false,
  };

  it('posture shifts the targets without touching the flexibility buckets', () => {
    const neutral = calculateRiderFit(base);
    const balance = calculateRiderFit({ ...base, posture: 'balance' });
    const sport = calculateRiderFit({ ...base, posture: 'sport' });
    const comfort = calculateRiderFit({ ...base, posture: 'comfort' });

    // Default posture is `Баланс`, so an unset field behaves exactly like it.
    expect(balance.targetStackMm).toBe(neutral.targetStackMm);
    expect(balance.targetReachMm).toBe(neutral.targetReachMm);

    expect(sport.targetStackMm).toBeLessThan(balance.targetStackMm);
    expect(comfort.targetStackMm).toBeGreaterThan(balance.targetStackMm);
    expect(sport.targetReachMm).toBeGreaterThan(comfort.targetReachMm);
  });

  it('flexibility and posture corrections add up independently', () => {
    const neutral = calculateRiderFit(base);
    const lowOnly = calculateRiderFit({ ...base, flexibility: 'low' });
    const comfortOnly = calculateRiderFit({ ...base, posture: 'comfort' });
    const both = calculateRiderFit({ ...base, flexibility: 'low', posture: 'comfort' });

    const flexibilityDelta = lowOnly.targetStackMm - neutral.targetStackMm;
    const postureDelta = comfortOnly.targetStackMm - neutral.targetStackMm;

    expect(flexibilityDelta).not.toBe(0);
    expect(postureDelta).not.toBe(0);
    expect(both.targetStackMm - neutral.targetStackMm).toBe(flexibilityDelta + postureDelta);
  });
});

describe('Geometry Fit Calculator — 15 Reference Profiles', () => {
  REFERENCE_PROFILES.forEach((tc) => {
    it(`[${tc.id}] ${tc.description}`, () => {
      const result = calculateRiderFit(tc.input);

      expect(result.recommendedSizeLabel).toBe(tc.expected.size);
      expect(result.targetStackMm).toBeGreaterThanOrEqual(tc.expected.stackRange[0]);
      expect(result.targetStackMm).toBeLessThanOrEqual(tc.expected.stackRange[1]);
      expect(result.targetReachMm).toBeGreaterThanOrEqual(tc.expected.reachRange[0]);
      expect(result.targetReachMm).toBeLessThanOrEqual(tc.expected.reachRange[1]);
      expect(result.crankLengthMm).toBe(tc.expected.crankLengthMm);

      if (tc.expected.secondarySize) {
        expect(result.secondarySizeLabel).toBe(tc.expected.secondarySize);
      }
      if (tc.expected.toeOverlapRisk !== undefined) {
        expect(result.toeOverlapRisk).toBe(tc.expected.toeOverlapRisk);
      }
      if (tc.expected.warnings) {
        expect(result.warnings).toEqual(expect.arrayContaining(tc.expected.warnings));
      }
    });
  });
});
