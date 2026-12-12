import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import MeasurementsCard from '../MeasurementsCard';
import ProModeToggle from '../ProModeToggle';
import type { FitMode, RiderProfile } from '../../types/geometry.types';

const PROFILE: RiderProfile = {
  discipline: 'road',
  heightCm: 178,
  inseamCm: 82,
  isInseamEstimated: false,
};

const renderCard = (mode: FitMode): string =>
  renderToStaticMarkup(
    <MeasurementsCard
      profile={PROFILE}
      mode={mode}
      onChange={() => undefined}
      onTogglePro={() => undefined}
    />,
  );

describe('ProModeToggle — prominent pill', () => {
  it('exposes the state through aria-pressed and the data attribute', () => {
    const off = renderToStaticMarkup(<ProModeToggle active={false} onToggle={() => undefined} />);
    expect(off).toContain('aria-pressed="false"');
    expect(off).toContain('data-pro-toggle="inactive"');
    expect(off).toContain('Pro-режим');

    const on = renderToStaticMarkup(<ProModeToggle active onToggle={() => undefined} />);
    expect(on).toContain('aria-pressed="true"');
    expect(on).toContain('data-pro-toggle="active"');
  });

  it('is a real button, not a native checkbox', () => {
    const markup = renderToStaticMarkup(<ProModeToggle active={false} onToggle={() => undefined} />);
    expect(markup).toContain('type="button"');
    expect(markup).toContain('aria-label="Pro-режим"');
    expect(markup).not.toContain('type="checkbox"');
  });
});

describe('MeasurementsCard — Pro pill reveals the Pro fields', () => {
  it('keeps the pill inactive and hides the Pro inputs in basic mode', () => {
    const markup = renderCard('basic');
    expect(markup).toContain('aria-pressed="false"');
    expect(markup).toContain('Pro-режим');
    expect(markup).not.toContain('Размах рук');
    expect(markup).not.toContain('Гибкость спины');
    expect(markup).not.toContain('rider-shoe');
  });

  it('marks the pill active and renders the Pro inputs after the toggle', () => {
    const markup = renderCard('pro');
    expect(markup).toContain('aria-pressed="true"');
    expect(markup).toContain('data-pro-toggle="active"');
    expect(markup).toContain('Размах рук');
    expect(markup).toContain('Гибкость спины');
    expect(markup).toContain('rider-shoe');
  });
});
