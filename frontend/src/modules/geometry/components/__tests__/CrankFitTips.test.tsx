import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import CrankFitTips from '../CrankFitTips';
import CrankLengthControl from '../CrankLengthControl';
import { computeCrankFitAdjustments } from '../../math/crankFitAdjustments';

describe('CrankFitTips', () => {
  it('renders nothing while the crank equals the recommendation', () => {
    const adjustments = computeCrankFitAdjustments({ recommendedCrankMm: 170, saddleHeightMm: 733 });
    expect(renderToStaticMarkup(<CrankFitTips adjustments={adjustments} />)).toBe('');
    expect(renderToStaticMarkup(<CrankFitTips />)).toBe('');
  });

  it('renders the header and three tips for a shorter crank', () => {
    const adjustments = computeCrankFitAdjustments({
      recommendedCrankMm: 170,
      selectedCrankMm: 160,
      saddleHeightMm: 733,
    });
    const markup = renderToStaticMarkup(<CrankFitTips adjustments={adjustments} />);
    expect(markup).toContain('data-testid="crank-fit-tips"');
    expect(markup).toContain('Шатуны: 160 мм');
    expect(markup).toContain('рекомендация 170 мм');
    expect(markup.match(/<li/g)).toHaveLength(3);
    expect(markup).toContain('Седло: поднять на +10 мм');
  });
});

describe('CrankLengthControl', () => {
  it('renders the stepper, five preset pills and no reset link at the default', () => {
    const markup = renderToStaticMarkup(
      <CrankLengthControl recommendedCrankMm={170} selectedCrankMm={170} onChange={() => undefined} />,
    );
    expect(markup).toContain('Длина шатунов');
    expect(markup).toContain('170</span>');
    expect(markup.match(/data-crank-preset=/g)).toHaveLength(5);
    expect(markup).not.toContain('Сбросить (рек.');
  });

  it('shows the reset link once the crank is overridden', () => {
    const markup = renderToStaticMarkup(
      <CrankLengthControl recommendedCrankMm={170} selectedCrankMm={160} onChange={() => undefined} />,
    );
    expect(markup).toContain('Сбросить (рек. 170 мм)');
    expect(markup).toContain('data-crank-preset="160"');
  });
});
