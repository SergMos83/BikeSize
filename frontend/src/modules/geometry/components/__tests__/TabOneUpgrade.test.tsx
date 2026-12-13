import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import BodyFitTab from '../BodyFitTab';
import BikeSvgVisualizer from '../BikeSvgVisualizer';
import FitDimensionButtons from '../FitDimensionButtons';
import ProModeToggle from '../ProModeToggle';
import { POSTURE_HINTS } from '../../math/fitTerms';
import { buildBikeShape } from '../../services/bikeGeometry';
import type { FitResult } from '../../math/calculator';
import type { RiderProfile } from '../../types/geometry.types';

/** Minimal road rider used by the tab. */
const PROFILE: RiderProfile = {
  discipline: 'road',
  heightCm: 178,
  inseamCm: 82,
  isInseamEstimated: false,
};

/** Minimal fit result with every field the results card renders. */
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

/** Static markup of Tab 1. */
const renderTab = (): string =>
  renderToStaticMarkup(
    <BodyFitTab
      profile={PROFILE}
      result={RESULT}
      matches={[]}
      isLoadingMatches={false}
      onChange={() => undefined}
      onSelectMatch={() => undefined}
      onOpenCatalog={() => undefined}
    />,
  );

/** Single-result blueprint of one discipline with an optional active dimension. */
const renderBike = (
  discipline: 'road' | 'gravel' | 'mtb' | 'city',
  activeDimension: 'stack_reach' | 'saddle' | 'crank' | 'stem' = 'stack_reach',
): string =>
  renderToStaticMarkup(
    <BikeSvgVisualizer
      stackMm={610}
      reachMm={450}
      saddleHeightMm={690}
      crankLengthMm={172.5}
      discipline={discipline}
      activeDimension={activeDimension}
      stemRangeMm={[90, 100]}
    />,
  );

describe('Tab 1 — discipline selector moved above the results', () => {
  it('places «Тип велосипеда» after the body measurements and before the result card', () => {
    const markup = renderTab();
    const measurements = markup.indexOf('Замеры тела');
    const discipline = markup.indexOf('Тип велосипеда');
    const posture = markup.indexOf('Характер посадки');
    const results = markup.indexOf('Результат подбора');

    expect(measurements).toBeGreaterThanOrEqual(0);
    expect(discipline).toBeGreaterThan(measurements);
    expect(posture).toBeGreaterThan(discipline);
    expect(results).toBeGreaterThan(posture);
    for (const label of ['Шоссе', 'Грэвел', 'МТБ', 'Город', 'Спорт', 'Баланс', 'Комфорт']) {
      expect(markup).toContain(label);
    }
  });

  it('renders the one-line posture caption for the default balance preset', () => {
    const markup = renderTab();
    expect(markup).toContain('data-testid="posture-hint"');
    expect(markup).toContain(POSTURE_HINTS.balance);
    expect(POSTURE_HINTS.sport).toContain('даунсайзинг');
    expect(POSTURE_HINTS.sport).toContain('низкий рулевой стакан');
    expect(POSTURE_HINTS.comfort).toContain('больше Стэк');
  });
});

describe('Tab 1 — tubular silhouette details', () => {
  it('draws the modern MTB suspension fork, two disc rotors and the derailleur cage', () => {
    const markup = renderBike('mtb');
    expect(markup).toContain('data-silhouette="mtb"');
    expect(markup).toContain('data-fork="suspension"');
    expect(markup).toContain('data-fork-crown');
    expect(markup.match(/data-rotor/g)).toHaveLength(2);
    expect(markup).toContain('data-derailleur');
    // Double-walled tubes: colour wall + card-coloured inner cutout.
    expect(markup).toContain('stroke="var(--c-card)"');
    // Studio-grade: no chain or shift cables near the bottom bracket.
    expect(markup).not.toContain('data-chain');
    expect(markup).not.toContain('NaN');
  });

  it('keeps the slim rigid fork on road and gravel, the beefy one only on MTB', () => {
    expect(renderBike('road')).toContain('data-fork="slimRigid"');
    expect(renderBike('gravel')).toContain('data-fork="gravelRigid"');
    expect(renderBike('city')).toContain('data-fork="slimRigid"');
    expect(renderBike('road')).not.toContain('data-fork="suspension"');
  });

  it('drops the MTB top-tube junction far below the stack (low standover)', () => {
    const mtb = buildBikeShape({ stackMm: 610, reachMm: 450, discipline: 'mtb' });
    const road = buildBikeShape({ stackMm: 560, reachMm: 390, discipline: 'road' });
    expect(mtb.stTop.y).toBeLessThan(mtb.htTop.y - 100);
    expect(road.stTop.y).toBeGreaterThan(road.htTop.y);
  });
});

describe('Tab 1 — orange active measurement highlights', () => {
  it('paints the whole personal callout in #F97316 and leaves СТЭК / РИЧ blue', () => {
    const defaultMarkup = renderBike('road');
    expect(defaultMarkup).toContain('>СТЭК 610 мм</text>');

    const saddleMarkup = renderBike('road', 'saddle');
    expect(saddleMarkup).toContain('data-dimension="saddle"');
    expect(saddleMarkup).toContain('stroke="#F97316"');
    expect(saddleMarkup).not.toContain('data-dimension="stack_reach"');
  });

  it('marks the selected bottom button with the orange ring', () => {
    const markup = renderToStaticMarkup(
      <FitDimensionButtons
        activeDimension="crank"
        saddleHeightMm={690}
        crankLengthMm={172.5}
        stemRangeMm={[90, 100]}
        inseamCm={82}
        onSelect={() => undefined}
      />,
    );
    const active = /<button[^>]*data-dimension-button="crank"[^>]*>/.exec(markup)?.[0] ?? '';
    expect(active).toContain('ring-[#F97316]');
    expect(active).toContain('text-[#F97316]');
  });
});

describe('Tab 1 — high-contrast neutral Pro pill', () => {
  it('uses the crisp light-gray outline in both themes', () => {
    const markup = renderToStaticMarkup(<ProModeToggle active={false} onToggle={() => undefined} />);
    expect(markup).toContain('border-slate-300/75');
    expect(markup).toContain('bg-white/[0.08]');
    expect(markup).toContain('light:border-slate-500/80');
    expect(markup).toContain('light:bg-slate-900/[0.06]');
  });
});
