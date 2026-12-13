/** `⚡ Профи` WorldTour preset + dual-size range regression suite. */
import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import FitControls from '../modules/geometry/components/FitControls';
import FitResultsCard from '../modules/geometry/components/FitResultsCard';
import { postureAfterProToggle } from '../modules/geometry/components/BodyFitTab';
import { calculateRiderFit } from '../modules/geometry/math/calculator';
import { computeProPelotonTargets } from '../modules/geometry/math/proPelotonFit';
import { POSTURE_HINTS } from '../modules/geometry/math/fitTerms';
import type { RiderProfile } from '../modules/geometry/types/geometry.types';

const RIDER: RiderProfile = { discipline: 'road', heightCm: 175, inseamCm: 0, isInseamEstimated: true };

const renderPosture = (proMode: boolean, posture?: RiderProfile['posture']) =>
  renderToStaticMarkup(
    createElement(FitControls, { profile: { ...RIDER, posture }, onChange: () => undefined, proMode }),
  );

describe('⚡ Профи — Pro-mode only posture', () => {
  it('hides the pro preset while Pro-режим is off', () => {
    const markup = renderPosture(false);
    expect(markup).not.toContain('⚡ Профи');
    for (const label of ['Спорт', 'Баланс', 'Комфорт']) expect(markup).toContain(label);
  });

  it('reveals the 4-button layout and the WorldTour caption while Pro-режим is on', () => {
    const markup = renderPosture(true, 'pro_peloton');
    expect(markup).toContain('⚡ Профи');
    expect(markup).toContain(POSTURE_HINTS.pro_peloton);
    for (const label of ['Спорт', 'Баланс', 'Комфорт']) expect(markup).toContain(label);
  });

  it('resets pro_peloton → sport when Pro-режим is switched off', () => {
    expect(postureAfterProToggle('pro_peloton', false)).toBe('sport');
    expect(postureAfterProToggle('pro_peloton', true)).toBe('pro_peloton');
    expect(postureAfterProToggle(undefined, false)).toBe('balance');
  });
});

describe('Pro-peloton regression targets', () => {
  it('175 cm road lands on the compact WorldTour cockpit', () => {
    const targets = computeProPelotonTargets(175, 'road');
    const fit = calculateRiderFit({ ...RIDER, posture: 'pro_peloton' });
    expect(targets?.stackMm).toBeGreaterThanOrEqual(525);
    expect(targets?.stackMm).toBeLessThanOrEqual(534);
    expect(targets?.reachMm).toBeGreaterThanOrEqual(380);
    expect(targets?.reachMm).toBeLessThanOrEqual(384);
    expect(fit.targetStackMm).toBeGreaterThanOrEqual(525);
    expect(fit.targetStackMm).toBeLessThanOrEqual(548);
    expect(fit.stemRangeMm).toEqual([120, 135]);
    expect(fit.recommendedSizeLabel).toBe('S / 51');
    expect(fit.alternativeSizeLabel).toBe('M / 54');
    expect(fit.alternativeHint).toBe('Стандартная / эндуранс ростовка');
  });

  it('179 cm road lands on 540–546 mm stack with a taller standard alternative', () => {
    const fit = calculateRiderFit({ ...RIDER, heightCm: 179, posture: 'pro_peloton' });
    expect(fit.targetStackMm).toBeGreaterThanOrEqual(540);
    expect(fit.targetStackMm).toBeLessThanOrEqual(546);
    expect(fit.targetReachMm).toBeGreaterThanOrEqual(384);
    expect(fit.targetReachMm).toBeLessThanOrEqual(388);
    expect(fit.recommendedSizeLabel).toBe('M / 54');
    expect(fit.alternativeSizeLabel).toBe('M/L / 56');
    expect(fit.stemRangeMm).toEqual([120, 135]);
  });

  it('185 cm gravel lands on 595–607 mm stack with a 110–120 mm stem', () => {
    const fit = calculateRiderFit({
      ...RIDER,
      discipline: 'gravel',
      heightCm: 185,
      posture: 'pro_peloton',
    });
    expect(fit.targetStackMm).toBeGreaterThanOrEqual(595);
    expect(fit.targetStackMm).toBeLessThanOrEqual(607);
    expect(fit.targetReachMm).toBeGreaterThanOrEqual(397);
    expect(fit.targetReachMm).toBeLessThanOrEqual(402);
    expect(fit.stemRangeMm).toEqual([110, 120]);
  });

  it('180 cm MTB preserves the benchmark L sizing with a 75–85 mm stem', () => {
    const fit = calculateRiderFit({
      ...RIDER,
      discipline: 'mtb',
      heightCm: 180,
      posture: 'pro_peloton',
    });
    expect(fit.recommendedSizeLabel).toBe('L');
    expect(fit.targetStackMm).toBeGreaterThanOrEqual(605);
    expect(fit.targetStackMm).toBeLessThanOrEqual(615);
    expect(fit.targetReachMm).toBeGreaterThanOrEqual(470);
    expect(fit.targetReachMm).toBeLessThanOrEqual(480);
    expect(fit.stemRangeMm).toEqual([75, 85]);
  });

  it('city falls back to the clean sport targets', () => {
    const pro = calculateRiderFit({ ...RIDER, discipline: 'city', posture: 'pro_peloton' });
    const sport = calculateRiderFit({ ...RIDER, discipline: 'city', posture: 'sport' });
    expect(pro.targetStackMm).toBe(sport.targetStackMm);
    expect(pro.targetReachMm).toBe(sport.targetReachMm);
    expect(pro.stemRangeMm).toEqual(sport.stemRangeMm);
  });
});


describe('Dual-size range output', () => {
  it('renders the primary badge and the compact alternative sub-pill', () => {
    const result = calculateRiderFit({ ...RIDER, posture: 'balance' });
    const markup = renderToStaticMarkup(
      createElement(FitResultsCard, {
        profile: RIDER,
        result,
        matches: [],
        isLoadingMatches: false,
        onSelectMatch: () => undefined,
        onOpenCatalog: () => undefined,
      }),
    );
    expect(markup).toContain('data-testid="alternative-size"');
    expect(markup).toContain('+ S / 51');
    expect(markup).toContain(result.alternativeHint as string);
  });

  it('balance / sport show the smaller size, comfort the larger one', () => {
    const balance = calculateRiderFit({ ...RIDER, posture: 'balance' });
    const sport = calculateRiderFit({ ...RIDER, posture: 'sport' });
    const comfort = calculateRiderFit({ ...RIDER, posture: 'comfort' });
    expect(balance.recommendedSizeLabel).toBe('M / 54');
    expect(balance.alternativeSizeLabel).toBe('S / 51');
    expect(sport.alternativeSizeLabel).toBe('XXS / 47');
    expect(comfort.alternativeSizeLabel).toBe('M/L / 56');
    expect(comfort.alternativeHint).toContain('Более высокий стакан');
  });
});

