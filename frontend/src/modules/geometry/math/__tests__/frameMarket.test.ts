import { describe, it, expect } from 'vitest';
import {
  ARCHIVE_BADGE_LABEL,
  ARCHIVE_BADGE_LABEL_EN,
  formatFrameTitle,
  isArchiveFrame,
} from '../frameMarket';

describe('formatFrameTitle', () => {
  it('appends the model year in brackets when known', () => {
    expect(formatFrameTitle({ brand: 'Merida', model: 'Big.Nine 500', modelYear: 2018 })).toBe(
      'Merida Big.Nine 500 (2018)',
    );
  });

  it('omits the bracket for a missing or null year', () => {
    const frame = { brand: 'Shulz', model: 'Lentus' };
    expect(formatFrameTitle(frame)).toBe('Shulz Lentus');
    expect(formatFrameTitle({ ...frame, modelYear: null })).toBe('Shulz Lentus');
  });

  it('keeps a zero-free year rendering untouched', () => {
    expect(formatFrameTitle({ brand: 'Format', model: '1414', modelYear: 2004 })).toBe(
      'Format 1414 (2004)',
    );
  });
});

describe('isArchiveFrame', () => {
  it('flags only explicitly archived frames', () => {
    expect(isArchiveFrame({ isCurrentMarket: false })).toBe(true);
    expect(isArchiveFrame({ isCurrentMarket: true })).toBe(false);
  });

  it('treats a missing flag as current market', () => {
    expect(isArchiveFrame({})).toBe(false);
  });
});

describe('archive badge copy', () => {
  it('exposes the Russian label plus the English equivalent', () => {
    expect(ARCHIVE_BADGE_LABEL).toBe('Архив / Вторичка');
    expect(ARCHIVE_BADGE_LABEL_EN).toBe('Archive / Used');
  });
});
