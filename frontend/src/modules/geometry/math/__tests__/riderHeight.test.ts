import { describe, expect, it } from 'vitest';
import { estimateRiderHeight, ettGuardrailMaxCm, heightFitsRange } from '../riderHeight';
import { explainFrame } from '../comparator';
import type { CatalogFrame } from '../../types/geometry.types';

const frame = (over: Partial<CatalogFrame> = {}): CatalogFrame => ({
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

describe('estimateRiderHeight — Giant Revolt gravel ladder', () => {
  const small = estimateRiderHeight({
    discipline: 'gravel',
    stackMm: 570,
    reachMm: 381,
    ettMm: 550,
    seatTubeLengthMm: 450,
  });

  it('recommends ~165–172 cm for the tall-stack S frame', () => {
    expect(small).toEqual({ minCm: 165, maxCm: 172 });
  });

  it('never recommends 178 cm for the S frame', () => {
    expect(heightFitsRange(small, 178, 0)).toBe(false);
  });

  it('fits a 178 cm rider on the M and ML sizes', () => {
    const medium = estimateRiderHeight({
      discipline: 'gravel',
      stackMm: 585,
      reachMm: 387,
      ettMm: 565,
      seatTubeLengthMm: 480,
    });
    const mediumLarge = estimateRiderHeight({
      discipline: 'gravel',
      stackMm: 600,
      reachMm: 393,
      ettMm: 575,
      seatTubeLengthMm: 500,
    });
    expect(heightFitsRange(medium, 178)).toBe(true);
    expect(heightFitsRange(mediumLarge, 178)).toBe(true);
    expect(medium.minCm).toBeGreaterThanOrEqual(170);
    expect(mediumLarge.maxCm).toBeGreaterThanOrEqual(180);
  });

  it('is the single source of truth of «Примерить на себя»', () => {
    expect(explainFrame(frame()).realHeightRangeCm).toEqual([165, 172]);
  });
});

describe('estimateRiderHeight — road endurance frames (no stack penalty)', () => {
  it('keeps the tall-stack Giant Defy S inside its claimed 165–175 grid', () => {
    const defy = estimateRiderHeight({
      discipline: 'road',
      stackMm: 541,
      reachMm: 375,
      ettMm: 530,
      seatTubeLengthMm: 445,
    });
    expect(defy.minCm).toBeGreaterThanOrEqual(164);
    expect(defy.maxCm).toBeGreaterThanOrEqual(171);
    expect(defy.maxCm).toBeLessThanOrEqual(176);
  });

  it('never punishes an endurance head tube for being taller than a race one', () => {
    const race = estimateRiderHeight({
      discipline: 'road',
      stackMm: 528,
      reachMm: 383,
      ettMm: 535,
      seatTubeLengthMm: 445,
    });
    const endurance = estimateRiderHeight({
      discipline: 'road',
      stackMm: 596,
      reachMm: 393,
      ettMm: 575,
      seatTubeLengthMm: 480,
    });
    expect(endurance.maxCm).toBeGreaterThan(race.maxCm);
  });
});

describe('estimateRiderHeight — ETT guardrail', () => {
  it('caps only very short top tubes and never touches normal ladders', () => {
    expect(ettGuardrailMaxCm(530)).toBe(178);
    expect(ettGuardrailMaxCm(500)).toBeCloseTo(167.5);
    expect(ettGuardrailMaxCm(560)).toBeNull();
  });

  it('scales the cap down proportionally with a shorter ETT', () => {
    expect(ettGuardrailMaxCm(500)!).toBeLessThan(ettGuardrailMaxCm(520)!);
  });
});

describe('estimateRiderHeight — modern MTB cockpits', () => {
  it('keeps a long-reach trail frame calibrated', () => {
    expect(
      estimateRiderHeight({ discipline: 'mtb', stackMm: 640, reachMm: 470, ettMm: 620 }),
    ).toEqual({ minCm: 175, maxCm: 185 });
  });

  it('calibrates an XL long-reach frame without overestimating', () => {
    const xl = estimateRiderHeight({
      discipline: 'mtb',
      stackMm: 660,
      reachMm: 500,
      ettMm: 650,
    });
    expect(xl.minCm).toBeGreaterThanOrEqual(183);
    expect(xl.maxCm).toBeLessThanOrEqual(196);
  });
});

describe('estimateRiderHeight — missing ETT', () => {
  it('falls back to reach only and skips the ETT guardrail', () => {
    expect(estimateRiderHeight({ discipline: 'gravel', stackMm: 570, reachMm: 381 })).toEqual({
      minCm: 160,
      maxCm: 167,
    });
  });
});
