import { describe, expect, it } from 'vitest';
import {
  CRANK_MAX_MM,
  CRANK_MIN_MM,
  clampCrankMm,
  computeCrankFitAdjustments,
  buildCrankTips,
  formatCrankMm,
} from '../math/crankFitAdjustments';
import { calculateRiderFit } from '../math/calculator';
import type { RiderProfile } from '../types/geometry.types';

/** 178 / 82 road rider: 82 cm inseam sits in the `< 82.5 → 170 mm` crank bucket. */
const PROFILE: RiderProfile = {
  discipline: 'road',
  heightCm: 178,
  inseamCm: 82,
  isInseamEstimated: false,
};

describe('crankFitAdjustments — saddle / drop compensation', () => {
  it('raises the saddle by the delta for a shorter crank and moves the drop', () => {
    const adj = computeCrankFitAdjustments({
      recommendedCrankMm: 170,
      selectedCrankMm: 160,
      saddleHeightMm: 733,
    });
    expect(adj.deltaMm).toBe(-10);
    expect(adj.isModified).toBe(true);
    expect(adj.saddleDeltaMm).toBe(10);
    expect(adj.saddleHeightMm).toBe(743);
    expect(adj.dropDeltaMm).toBe(10);
    expect(adj.effectiveReachDeltaMm).toBe(3);
  });

  it('lowers the saddle for a longer crank and mirrors the drop delta', () => {
    const adj = computeCrankFitAdjustments({
      recommendedCrankMm: 170,
      selectedCrankMm: 180,
      saddleHeightMm: 733,
    });
    expect(adj.deltaMm).toBe(10);
    expect(adj.saddleHeightMm).toBe(723);
    expect(adj.saddleDeltaMm).toBe(-10);
    expect(adj.dropDeltaMm).toBe(-10);
    expect(adj.effectiveReachDeltaMm).toBe(-3);
    expect(adj.tips).toHaveLength(3);
  });

  it('keeps the base saddle height and returns no tips for the recommended crank', () => {
    const implicit = computeCrankFitAdjustments({ recommendedCrankMm: 170, saddleHeightMm: 733 });
    const explicit = computeCrankFitAdjustments({
      recommendedCrankMm: 170,
      selectedCrankMm: 170,
      saddleHeightMm: 733,
    });
    for (const adj of [implicit, explicit]) {
      expect(adj.isModified).toBe(false);
      expect(adj.deltaMm).toBe(0);
      expect(adj.saddleHeightMm).toBe(733);
      expect(adj.dropDeltaMm).toBe(0);
      expect(adj.effectiveReachDeltaMm).toBe(0);
      expect(adj.tips).toEqual([]);
    }
  });

  it('clamps the selection into 150–180 mm on the 2.5 mm grid', () => {
    expect(clampCrankMm(120)).toBe(CRANK_MIN_MM);
    expect(clampCrankMm(220)).toBe(CRANK_MAX_MM);
    expect(clampCrankMm(172.4)).toBe(172.5);
    expect(clampCrankMm(172.5)).toBe(172.5);
    expect(clampCrankMm(151)).toBe(150);
    const clamped = computeCrankFitAdjustments({
      recommendedCrankMm: 170,
      selectedCrankMm: 200,
      saddleHeightMm: 700,
    });
    expect(clamped.selectedCrankMm).toBe(180);
    expect(clamped.saddleHeightMm).toBe(690);
  });
});

describe('crankFitAdjustments — biomechanical tips', () => {
  it('explains the saddle raise, knee clearance and cockpit drop of a shorter crank', () => {
    const tips = buildCrankTips(170, 160);
    expect(tips).toHaveLength(3);
    expect(tips[0]).toContain('⬆️ Седло: поднять на +10 мм');
    expect(tips[1]).toContain('на +20 мм больше зазора в верхней точке');
    expect(tips[2]).toContain('перепад к рулю вырос на +10 мм');
  });

  it('mirrors the guidance for a longer crank', () => {
    const tips = buildCrankTips(170, 175);
    expect(tips).toHaveLength(3);
    expect(tips[0]).toContain('⬇️ Седло: опустить на −5 мм');
    expect(tips[1]).toContain('на −10 мм меньше зазора в верхней точке');
    expect(tips[2]).toContain('перепад к рулю стал меньше на −5 мм');
  });

  it('formats fractional crank lengths cleanly', () => {
    expect(formatCrankMm(172.5)).toBe('172.5');
    expect(formatCrankMm(170)).toBe('170');
  });
});

describe('calculateRiderFit with a crank override', () => {
  it('passes the selected crank through and adjusts saddle, reach and tips', () => {
    const base = calculateRiderFit(PROFILE);
    expect(base.crankLengthMm).toBe(170);
    expect(base.crankFitAdjustments?.isModified).toBe(false);
    expect(base.crankFitAdjustments?.tips).toEqual([]);

    const shorter = calculateRiderFit({ ...PROFILE, selectedCrankMm: 160 });
    expect(shorter.crankLengthMm).toBe(160);
    expect(shorter.crankFitAdjustments?.deltaMm).toBe(-10);
    expect(shorter.crankFitAdjustments?.isModified).toBe(true);
    expect(shorter.saddleHeightMm).toBe(base.saddleHeightMm + 10);
    expect(shorter.targetReachMm).toBe(base.targetReachMm + 3);
    expect(shorter.targetStackMm).toBe(base.targetStackMm);
    expect(shorter.crankFitAdjustments?.tips).toHaveLength(3);

    const longer = calculateRiderFit({ ...PROFILE, selectedCrankMm: 180 });
    expect(longer.saddleHeightMm).toBe(base.saddleHeightMm - 10);
    expect(longer.targetReachMm).toBe(base.targetReachMm - 3);
  });
});
