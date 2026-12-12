import { describe, expect, it } from 'vitest';
import { estimateRiderHeight, heightFitsRange } from '../riderHeight';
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
    });
    const mediumLarge = estimateRiderHeight({
      discipline: 'gravel',
      stackMm: 600,
      reachMm: 393,
      ettMm: 575,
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

describe('estimateRiderHeight — road stack normalization & ETT guardrail', () => {
  it('lowers (never raises) the estimate for a tall endurance head tube', () => {
    const tall = estimateRiderHeight({
      discipline: 'road',
      stackMm: 640,
      reachMm: 385,
      ettMm: 565,
    });
    const normal = estimateRiderHeight({
      discipline: 'road',
      stackMm: 550,
      reachMm: 385,
      ettMm: 565,
    });
    expect(tall.maxCm).toBeLessThan(normal.maxCm);
    expect(tall.maxCm).toBeLessThanOrEqual(175);
  });

  it('caps a short-ETT road frame at the 174 cm guardrail', () => {
    const short = estimateRiderHeight({
      discipline: 'road',
      stackMm: 560,
      reachMm: 400,
      ettMm: 550,
    });
    expect(short.maxCm).toBeLessThanOrEqual(174);
  });

  it('scales the cap down proportionally with a shorter ETT', () => {
    const short = estimateRiderHeight({
      discipline: 'road',
      stackMm: 560,
      reachMm: 400,
      ettMm: 550,
    });
    const shorter = estimateRiderHeight({
      discipline: 'road',
      stackMm: 540,
      reachMm: 390,
      ettMm: 520,
    });
    expect(shorter.maxCm).toBeLessThan(short.maxCm);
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
