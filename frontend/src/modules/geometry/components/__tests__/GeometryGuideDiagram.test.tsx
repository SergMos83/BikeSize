import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { CatalogFrame } from '../../types/geometry.types';
import { computeFrameNodes } from '../../svg/frameNodes';
import { buildFrameViewport } from '../../svg/frameViewport';
import GeometryGuideDiagram from '../GeometryGuideDiagram';
import { buildGuideCallouts } from '../geometryGuideCallouts';
import {
  GUIDE_KEYS,
  GUIDE_LABELS,
  formatGuideValue,
  guideFieldOfKey,
  guideKeyOfField,
  normalizeGuideKey,
  toggleGuideKey,
} from '../geometryGuideMarkers';

const frame = (overrides: Partial<CatalogFrame> = {}): CatalogFrame => ({
  id: 'frame-a',
  brand: 'Test',
  model: 'Road',
  discipline: 'road',
  sizeLabel: 'M',
  stackMm: 560,
  reachMm: 390,
  ettMm: 545,
  claimedMinHeightCm: null,
  claimedMaxHeightCm: null,
  staDeg: 73.5,
  htaDeg: 73.5,
  standoverMm: 780,
  wheelbaseMm: 995,
  headTubeLengthMm: 150,
  seatTubeLengthMm: 540,
  chainstayMm: 410,
  bbDropMm: 70,
  forkRakeMm: 45,
  frontCenterMm: 590,
  trailMm: 58,
  wheelSize: 28,
  isCurrentMarket: true,
  modelYear: 2026,
  ...overrides,
});

const render = (highlightedKey: string | null = null): string =>
  renderToStaticMarkup(<GeometryGuideDiagram frame={frame()} highlightedKey={highlightedKey} />);

const count = (markup: string, needle: string): number => markup.split(needle).length - 1;

const finite = (value: number): boolean => Number.isFinite(value);

describe('GeometryGuideDiagram — interactive reference callouts', () => {
  it('renders all twelve chips and callouts expanded by default', () => {
    const markup = render();

    expect(markup).toContain('data-geometry-guide');
    expect(markup).toContain('aria-expanded="true"');
    expect(markup).toContain('Схема геометрии');
    expect(markup).toContain('data-guide-svg');
    expect(count(markup, 'data-guide-chip=')).toBe(12);
    for (const key of GUIDE_KEYS) {
      expect(markup).toContain(`data-guide-key="${key}"`);
      expect(markup).toContain(`data-guide-chip="${key}"`);
      expect(markup).toContain(GUIDE_LABELS[key]);
    }
    // Nothing highlighted until a chip or a table row is tapped.
    expect(count(markup, 'data-guide-active="true"')).toBe(0);
    expect(markup).not.toContain('NaN');
  });

  it('highlights the active callout line and chip in accent blue', () => {
    const markup = render('stack_mm');

    expect(markup).toMatch(
      /<g data-guide-key="stack_mm" data-guide-active="true"[^>]*stroke="#2E8BE6"/,
    );
    expect(count(markup, 'data-guide-active="true"')).toBe(1);
    expect(markup).toMatch(/<button[^>]*data-guide-chip="stack_mm"[^>]*aria-pressed="true"/);
    expect(markup).toMatch(/<button[^>]*data-guide-chip="reach_mm"[^>]*aria-pressed="false"/);
    expect(markup).toContain('>Стэк 560 мм<');
  });

  it('accepts table field keys and normalises both directions', () => {
    const markup = render('reachMm');

    expect(markup).toMatch(/<g data-guide-key="reach_mm" data-guide-active="true"/);
    expect(normalizeGuideKey('htaDeg')).toBe('head_tube_angle');
    expect(normalizeGuideKey('trail_mm')).toBe('trail_mm');
    expect(guideKeyOfField('seatTubeLengthMm')).toBe('seat_tube_mm');
    expect(guideFieldOfKey('bb_drop_mm')).toBe('bbDropMm');
    expect(guideFieldOfKey('unknown')).toBeNull();
  });

  it('clears the highlight on a second tap and formats every value', () => {
    expect(toggleGuideKey('stack_mm', 'stack_mm')).toBeNull();
    expect(toggleGuideKey('stack_mm', 'trail_mm')).toBe('trail_mm');
    expect(toggleGuideKey(null, 'ett_mm')).toBe('ett_mm');
    expect(formatGuideValue('stack_mm', 560)).toBe('560 мм');
    expect(formatGuideValue('head_tube_angle', 73.46)).toBe('73.5°');
    expect(formatGuideValue('trail_mm', null)).toBe('—');
  });

  it('builds finite callout lines and angle arcs for the solved frame', () => {
    const source = frame();
    const nodes = computeFrameNodes(source);
    const viewport = buildFrameViewport([nodes]);
    const callouts = buildGuideCallouts(source, nodes, viewport.project);

    expect(callouts).toHaveLength(12);
    for (const callout of callouts) {
      expect(finite(callout.a.x) && finite(callout.a.y)).toBe(true);
      expect(finite(callout.b.x) && finite(callout.b.y)).toBe(true);
      expect(finite(callout.at.x) && finite(callout.at.y)).toBe(true);
    }
    const byKey = Object.fromEntries(callouts.map((callout) => [callout.key, callout]));
    expect(byKey.stack_mm.value).toBe(560);
    expect(byKey.head_tube_angle.arcPath).toMatch(/^M .+ A .+ 0 0 [01] /);
    expect(byKey.seat_tube_angle.arcPath).toContain(' A ');
    expect(byKey.trail_mm.arcPath).toBeNull();
    expect(byKey.fork_rake_mm.value).toBe(45);
    expect(JSON.stringify(callouts)).not.toContain('NaN');
  });
});
