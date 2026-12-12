import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { CatalogFrame } from '../../types/geometry.types';
import BikeOverlaySvg from '../BikeOverlaySvg';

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
  isCurrentMarket: true,
  modelYear: 2026,
  ...overrides,
});

describe('BikeOverlaySvg — tubular double-walled contours', () => {
  it('draws both slot colours and all seven double-walled tubes', () => {
    const markup = renderToStaticMarkup(
      <BikeOverlaySvg
        frames={[
          { frame: frame(), accent: 'blue' },
          { frame: frame({ id: 'frame-b', stackMm: 585, reachMm: 402 }), accent: 'orange' },
        ]}
      />,
    );

    expect(markup).toContain('data-contour="#2E8BE6"');
    expect(markup).toContain('data-contour="#F97316"');
    for (const tube of [
      'down-tube',
      'top-tube',
      'seat-tube',
      'head-tube',
      'chainstay',
      'seatstay',
      'fork-blade',
    ]) {
      expect(markup).toContain(`data-tube="${tube}"`);
    }
    // Every tube is layered: outer colour, background cutout, centreline.
    expect(markup).toContain('stroke="var(--c-card)"');
    expect(markup).toContain('r="3.2"');
    expect(markup).not.toContain('NaN');
  });

  it('keeps the empty-state hint when no contour is checked', () => {
    const markup = renderToStaticMarkup(<BikeOverlaySvg frames={[]} />);
    expect(markup).toContain('Отметьте «контур»');
  });
});
