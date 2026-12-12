import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { CatalogFrame } from '../../types/geometry.types';
import GeometryComparisonTable from '../GeometryComparisonTable';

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
  standoverMm: null,
  wheelbaseMm: 990,
  isCurrentMarket: true,
  modelYear: 2026,
  ...overrides,
});

const renderTable = (frames: { frame: CatalogFrame; accent: 'blue' | 'orange' }[]): string =>
  renderToStaticMarkup(<GeometryComparisonTable frames={frames} />);

describe('GeometryComparisonTable — complete non-null geometry', () => {
  it('renders both slots with an accurate delta column', () => {
    const markup = renderTable([
      { frame: frame(), accent: 'blue' },
      {
        frame: frame({
          id: 'frame-b',
          stackMm: 572,
          reachMm: 378,
          htaDeg: 73,
          wheelbaseMm: 1002,
        }),
        accent: 'orange',
      },
    ]);

    expect(markup).toContain('Стэк (Stack)');
    expect(markup).toContain('560 мм');
    expect(markup).toContain('572 мм');
    expect(markup).toContain('+12 мм');
    expect(markup).toContain('-12 мм');
    expect(markup).toContain('-0.5°');
    expect(markup).toContain('Δ');
  });

  it('hides rows where both frames have null geometry', () => {
    const markup = renderTable([
      { frame: frame(), accent: 'blue' },
      { frame: frame({ id: 'frame-b' }), accent: 'orange' },
    ]);

    expect(markup).not.toContain('Стендовер');
    expect(markup).not.toContain('Трейл');
    expect(markup).not.toContain('data-geometry-row="standoverMm"');
    expect(markup).toContain('data-geometry-row="wheelbaseMm"');
  });

  it('keeps a row that only one frame reports and prints an em dash delta', () => {
    const markup = renderTable([
      { frame: frame(), accent: 'blue' },
      { frame: frame({ id: 'frame-b', wheelbaseMm: null }), accent: 'orange' },
    ]);

    expect(markup).toContain('Колёсная база (Wheelbase)');
    expect(markup).toContain('990 мм');
    expect(markup).toContain('—');
  });

  it('renders a single-frame sheet without the delta column', () => {
    const markup = renderTable([{ frame: frame({ standoverMm: 780 }), accent: 'blue' }]);

    expect(markup).toContain('Значение');
    expect(markup).not.toContain('Δ');
    expect(markup).toContain('780 мм');
    expect(markup).toContain('Стендовер (Standover)');
  });

  it('renders nothing when every field is null or the frame list is empty', () => {
    const empty = {
      ...frame(),
      stackMm: null,
      reachMm: null,
      ettMm: null,
      staDeg: null,
      htaDeg: null,
      wheelbaseMm: null,
    } as unknown as CatalogFrame;
    expect(renderTable([{ frame: empty, accent: 'blue' }])).toBe('');
    expect(renderTable([])).toBe('');
  });
});
