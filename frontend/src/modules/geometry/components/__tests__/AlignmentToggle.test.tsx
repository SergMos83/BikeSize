import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { CatalogFrame } from '../../types/geometry.types';
import AlignmentToggle from '../AlignmentToggle';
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

const optionTag = (markup: string, id: string): string => {
  const match = new RegExp(`<button[^>]*data-alignment-option="${id}"[^>]*>`).exec(markup);
  return match ? match[0] : '';
};

describe('AlignmentToggle — По земле | По каретке', () => {
  it('marks exactly one pill active and defaults the comparison to «По земле»', () => {
    const ground = renderToStaticMarkup(<AlignmentToggle value="ground" onChange={() => undefined} />);
    expect(optionTag(ground, 'ground')).toContain('aria-pressed="true"');
    expect(optionTag(ground, 'bb')).toContain('aria-pressed="false"');
    expect(ground).toContain('По земле');
    expect(ground).toContain('По каретке');

    const bb = renderToStaticMarkup(<AlignmentToggle value="bb" onChange={() => undefined} />);
    expect(optionTag(bb, 'bb')).toContain('aria-pressed="true"');
    expect(optionTag(bb, 'ground')).toContain('aria-pressed="false"');
  });
});

describe('BikeOverlaySvg — alignment mode', () => {
  const markupFor = (alignment?: 'ground' | 'bb'): string =>
    renderToStaticMarkup(
      <BikeOverlaySvg
        frames={[
          { frame: frame(), accent: 'blue' },
          { frame: frame({ id: 'frame-b', stackMm: 585, reachMm: 402 }), accent: 'orange' },
        ]}
        alignment={alignment}
      />,
    );

  it('defaults to the ground reference with a dashed ground line', () => {
    const markup = markupFor();
    expect(markup).toContain('data-alignment="ground"');
    expect(markup).toContain('data-ground-line="true"');
    expect(markup).toContain('stroke-dasharray="6 4"');
  });

  it('switches to the BB-anchored reference without dropping the contours', () => {
    const markup = markupFor('bb');
    expect(markup).toContain('data-alignment="bb"');
    expect(markup).toContain('data-contour="#2E8BE6"');
    expect(markup).toContain('data-contour="#F97316"');
    expect(markup).not.toContain('NaN');
  });
});
