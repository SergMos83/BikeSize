import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import BikeSvgVisualizer from '../BikeSvgVisualizer';
import FitDimensionButtons from '../FitDimensionButtons';
import {
  DIMENSION_HINTS,
  toggleDimension,
  type ActiveFitDimension,
} from '../fitDimensionsMeta';

/** Hook-free card row + hint box. */
const renderButtons = (activeDimension: ActiveFitDimension): string =>
  renderToStaticMarkup(
    <FitDimensionButtons
      activeDimension={activeDimension}
      saddleHeightMm={540}
      crankLengthMm={172.5}
      stemRangeMm={[90, 100]}
      onSelect={() => undefined}
    />,
  );

/** Single-result blueprint with the selected dimension. */
const renderBike = (activeDimension: ActiveFitDimension): string =>
  renderToStaticMarkup(
    <BikeSvgVisualizer
      stackMm={560}
      reachMm={390}
      saddleHeightMm={540}
      crankLengthMm={172.5}
      discipline="road"
      activeDimension={activeDimension}
      stemRangeMm={[90, 100]}
    />,
  );

/** One rendered card button tag. */
const buttonTag = (markup: string, id: string): string => {
  const match = new RegExp(`<button[^>]*data-dimension-button="${id}"[^>]*>`).exec(markup);
  return match ? match[0] : '';
};

describe('interactive fit dimensions — cards and helper box', () => {
  it('keeps the clean СТЭК / РИЧ default: no active card and the prompt hint', () => {
    const markup = renderButtons('stack_reach');
    for (const id of ['saddle', 'crank', 'stem']) {
      expect(buttonTag(markup, id)).toContain('aria-pressed="false"');
    }
    expect(markup).toContain(DIMENSION_HINTS.stack_reach);
  });

  it('marks exactly one card active and shows its beginner explanation', () => {
    for (const id of ['saddle', 'crank', 'stem'] as const) {
      const markup = renderButtons(id);
      expect(buttonTag(markup, id)).toContain('aria-pressed="true"');
      for (const other of ['saddle', 'crank', 'stem'] as const) {
        if (other !== id) expect(buttonTag(markup, other)).toContain('aria-pressed="false"');
      }
      expect(markup).toContain(DIMENSION_HINTS[id]);
    }
  });

  it('keeps the exact Russian explanations and the three values', () => {
    expect(DIMENSION_HINTS.saddle).toContain('от центра оси каретки вдоль подседельной трубы');
    expect(DIMENSION_HINTS.crank).toContain('до центра оси педали');
    expect(DIMENSION_HINTS.stem).toContain('от центра рулевой трубы (штока) до центра руля');
    const markup = renderButtons('stem');
    expect(markup).toContain('Седло, мм');
    expect(markup).toContain('Шатуны, мм');
    expect(markup).toContain('Вынос, мм');
    expect(markup).toContain('90–100');
  });

  it('toggles the active dimension and returns to stack_reach on a second tap', () => {
    expect(toggleDimension('stack_reach', 'saddle')).toBe('saddle');
    expect(toggleDimension('stack_reach', 'crank')).toBe('crank');
    expect(toggleDimension('stack_reach', 'stem')).toBe('stem');
    expect(toggleDimension('saddle', 'saddle')).toBe('stack_reach');
    expect(toggleDimension('crank', 'crank')).toBe('stack_reach');
    expect(toggleDimension('stem', 'stem')).toBe('stack_reach');
    expect(toggleDimension('saddle', 'crank')).toBe('crank');
  });
});

describe('interactive fit dimensions — blueprint callouts', () => {
  it('keeps the classic СТЭК / РИЧ lines by default and no personal overlay', () => {
    const markup = renderBike('stack_reach');
    expect(markup).toContain('>СТЭК 560 мм</text>');
    expect(markup).toContain('>РИЧ 390 мм</text>');
    expect(markup).not.toContain('data-dimension=');
  });

  it('draws the BB → saddle-top dimension with the saddle height', () => {
    const markup = renderBike('saddle');
    expect(markup).toContain('data-dimension="saddle"');
    expect(markup).toContain('>540 мм</text>');
    expect(markup).not.toContain('>СТЭК 560 мм</text>');
  });

  it('draws the BB → pedal-axle dimension with the crank length', () => {
    const markup = renderBike('crank');
    expect(markup).toContain('data-dimension="crank"');
    expect(markup).toContain('>172.5 мм</text>');
  });

  it('draws the steerer-top → handlebar-clamp dimension with the stem range', () => {
    const markup = renderBike('stem');
    expect(markup).toContain('data-dimension="stem"');
    expect(markup).toContain('>90–100 мм</text>');
  });

  it('polishes the silhouette with a translucent triangle, chainring and pedal', () => {
    const markup = renderBike('crank');
    expect(markup).toContain('fill-opacity="0.06"');
    expect(markup).toContain('r="9"');
    expect(markup).toContain('r="3.4"');
    // Both measurement anchors are round and dash-ended.
    expect(markup).toContain('stroke-dasharray="6 4"');
    expect(markup).toContain('fill="#2E8BE6" stroke="none"');
  });
});
