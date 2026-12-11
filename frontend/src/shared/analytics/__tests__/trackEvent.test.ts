import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sanitizeParams, trackEvent } from '../trackEvent';
import { getMetrikaCounterId, isMetrikaEnabled, sanitizeUrl } from '../metrika';

/** Telegram launch hash that must never reach Metrika / Webvisor. */
const TG_HASH = '#tgWebAppData=user%3D%7B%22id%22%3A777%7D&hash=deadbeef';

/** Installs a fake `window` with a Metrika stub, returning the spy. */
function stubWindow(options: { search?: string; ym?: unknown } = {}) {
  const ym = vi.fn();
  const win = {
    location: {
      origin: 'https://velogarage.example',
      pathname: '/mini/',
      search: options.search ?? '',
      hash: TG_HASH,
    },
    ym: options.ym === undefined ? ym : options.ym,
  };
  vi.stubGlobal('window', win);
  return ym;
}

beforeEach(() => {
  // `trackEvent` also posts the mapped funnel event: never hit the network here.
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: true })));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('sanitizeParams', () => {
  it('keeps whitelisted keys and drops everything else', () => {
    const clean = sanitizeParams({
      brand: 'Shulz',
      model: 'Lentus',
      size: 'M',
      discipline: 'gravel',
      mode: 'cpa',
      stars_amount: 50,
      telegram_id: 777,
      username: 'rider',
      first_name: 'Ivan',
      initData: 'query_id=AAA',
    });
    expect(clean).toEqual({
      brand: 'Shulz',
      model: 'Lentus',
      size: 'M',
      discipline: 'gravel',
      mode: 'cpa',
      stars_amount: 50,
    });
  });

  it('drops empty strings, non-finite numbers and undefined values', () => {
    expect(sanitizeParams({ brand: '   ', size: '', stars_amount: NaN })).toBeUndefined();
    expect(sanitizeParams({})).toBeUndefined();
    expect(sanitizeParams()).toBeUndefined();
  });

  it('truncates long values to 64 characters', () => {
    const clean = sanitizeParams({ model: 'x'.repeat(200) });
    expect(clean?.model).toHaveLength(64);
  });
});

describe('sanitizeUrl', () => {
  it('keeps origin + pathname only (no query, no #tgWebAppData)', () => {
    stubWindow();
    const url = sanitizeUrl();
    expect(url).toBe('https://velogarage.example/mini/');
    expect(url).not.toContain('tgWebAppData');
    expect(url).not.toContain('#');
  });

  it('never throws without a window', () => {
    expect(sanitizeUrl()).toBe('');
  });
});

describe('getMetrikaCounterId', () => {
  it('accepts digits only', () => {
    expect(getMetrikaCounterId('98765432')).toBe(98765432);
    expect(getMetrikaCounterId(' 12345 ')).toBe(12345);
  });

  it('rejects empty, non numeric and telegram-like values', () => {
    expect(getMetrikaCounterId('')).toBeNull();
    expect(getMetrikaCounterId('abc')).toBeNull();
    expect(getMetrikaCounterId('777777777777777777')).toBeNull();
  });

  it('reads VITE_YM_COUNTER_ID from the env', () => {
    vi.stubEnv('VITE_YM_COUNTER_ID', '44556677');
    expect(getMetrikaCounterId()).toBe(44556677);
  });

  it('stays disabled outside a production build', () => {
    vi.stubEnv('VITE_YM_COUNTER_ID', '44556677');
    expect(isMetrikaEnabled()).toBe(false);
  });
});

describe('trackEvent', () => {
  it('is a silent no-op when the Metrika tag is blocked', () => {
    stubWindow({ ym: undefined });
    expect(() => trackEvent('calc_used', { discipline: 'road' })).not.toThrow();
  });

  it('is a silent no-op without a window at all', () => {
    expect(() => trackEvent('donate_clicked', { stars_amount: 25 })).not.toThrow();
  });

  it('sends reachGoal with the counter id and sanitized params', () => {
    vi.stubEnv('VITE_YM_COUNTER_ID', '98765432');
    const ym = stubWindow();
    trackEvent('cpa_button_click', {
      brand: 'Shulz',
      model: 'Lentus',
      size: 'M',
      discipline: 'gravel',
      telegram_id: 777,
    });
    expect(ym).toHaveBeenCalledTimes(1);
    expect(ym).toHaveBeenCalledWith(98765432, 'reachGoal', 'cpa_button_click', {
      brand: 'Shulz',
      model: 'Lentus',
      size: 'M',
      discipline: 'gravel',
    });
  });

  it('logs the goal when ?_ym_debug=1 is present', () => {
    vi.stubEnv('VITE_YM_COUNTER_ID', '98765432');
    stubWindow({ search: '?_ym_debug=1' });
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    trackEvent('pro_mode_opened');
    expect(info).toHaveBeenCalledWith('[ym]', 'pro_mode_opened', {}, '(counter 98765432)');
  });

  it('swallows exceptions thrown by a broken counter', () => {
    vi.stubEnv('VITE_YM_COUNTER_ID', '98765432');
    stubWindow({
      ym: () => {
        throw new Error('blocked');
      },
    });
    expect(() => trackEvent('share_copied', { size: 'M' })).not.toThrow();
  });
});
