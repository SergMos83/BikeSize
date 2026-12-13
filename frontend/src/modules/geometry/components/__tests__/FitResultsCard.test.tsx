import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import FitResultsCard from '../FitResultsCard';
import type { FitResult } from '../../math/calculator';
import type { RiderProfile } from '../../types/geometry.types';

/** Minimal road rider used by the results card. */
const PROFILE: RiderProfile = {
  discipline: 'road',
  heightCm: 178,
  inseamCm: 82,
  isInseamEstimated: false,
};

/** Minimal fit result with every field the card renders. */
const RESULT: FitResult = {
  recommendedSizeLabel: 'M / 54',
  targetStackMm: 560,
  targetReachMm: 390,
  crankLengthMm: 172.5,
  toeOverlapRisk: false,
  warnings: [],
  isAnomaly: false,
  saddleHeightMm: 690,
  stemRangeMm: [90, 100],
  inseamCm: 82,
};

/** Static markup of the results card with no matching bikes. */
const renderCard = (): string =>
  renderToStaticMarkup(
    <FitResultsCard
      profile={PROFILE}
      result={RESULT}
      matches={[]}
      isLoadingMatches={false}
      onSelectMatch={() => undefined}
      onOpenCatalog={() => undefined}
    />,
  );

describe('FitResultsCard action row', () => {
  it('no longer renders the tire-pressure button on Tab 1', () => {
    const markup = renderCard();
    expect(markup).not.toContain('Давление в шинах');
    expect(markup).not.toContain('startapp=discipline_');
  });

  it('renders the viral «📋 Скопировать расчёт для чата» action as a full-width button', () => {
    const markup = renderCard();
    const shareButton = /<button[^>]*>📋 Скопировать расчёт для чата<\/button>/.exec(markup);
    expect(shareButton).not.toBeNull();
    expect(shareButton?.[0]).toContain('w-full');
  });

  it('shows the calm starting-baseline disclaimer under the results', () => {
    const markup = renderCard();
    expect(markup).toContain('data-testid="fit-baseline-note"');
    expect(markup).toContain('Стартовый биомеханический ориентир, а не замена очному байкфиту.');
    expect(markup).toContain('кольцами под выносом и длиной выноса');
  });
});
