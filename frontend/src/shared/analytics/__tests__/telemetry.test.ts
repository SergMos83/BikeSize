import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  EVENT_TO_FUNNEL,
  EVENTS_URL,
  FUNNEL_EVENTS,
  buildEventBody,
  initYandexMetrika,
  postFunnelEvent,
  trackEvent,
} from '../telemetry';

/** Telegram launch hash that must be stripped from the address bar. */
const TG_HASH = '#tgWebAppData=user%3D%7B%22id%22%3A777%7D&tgWebAppVersion=7.0';

/** Installs a `fetch` spy that resolves like a `204 No Content` answer. */
function stubFetch(impl?: () => Promise<unknown>) {
  const mock = vi.fn(impl ?? (() => Promise.resolve({ ok: true })));
  vi.stubGlobal('fetch', mock);
  return mock;
}

beforeEach(() => {
  stubFetch();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('funnel whitelist', () => {
  it('maps every known goal to one of the seven backend event names', () => {
    for (const funnelName of Object.values(EVENT_TO_FUNNEL)) {
      expect(FUNNEL_EVENTS).toContain(funnelName);
    }
    expect(FUNNEL_EVENTS).toHaveLength(7);
  });

  it('keeps the legacy Metrika goals on the same funnel rows', () => {
    expect(EVENT_TO_FUNNEL.calc_used).toBe('calculate_size');
    expect(EVENT_TO_FUNNEL.compare_tab_opened).toBe('compare_frames');
    expect(EVENT_TO_FUNNEL.cpa_button_click).toBe('slot_click');
  });
});

describe('buildEventBody', () => {
  it('keeps the whitelisted discipline and the compact meta note', () => {
    expect(
      buildEventBody('slot_click', {
        brand: 'Shulz',
        model: 'Lentus',
        size: 'M',
        discipline: 'gravel',
        telegram_id: 777,
        initData: 'query_id=AAA',
      }),
    ).toEqual({
      event_name: 'slot_click',
      discipline: 'gravel',
      meta: 'brand=Shulz;model=Lentus;size=M',
    });
  });

  it('never leaks personal data and truncates long values', () => {
    const body = buildEventBody('share_copied', { telegram_id: 777, username: 'rider' });
    expect(body).toEqual({ event_name: 'share_copied' });

    const long = buildEventBody('slot_click', { brand: 'x'.repeat(200), size: 'M' });
    expect(long.meta?.length).toBeLessThanOrEqual(120);
    expect(long.discipline).toBeUndefined();
  });
});

describe('postFunnelEvent', () => {
  it('posts the anonymized body with keepalive to /api/v1/events', () => {
    const fetchMock = stubFetch();
    postFunnelEvent('donate_clicked', { stars_amount: 50, discipline: 'road' });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(EVENTS_URL);
    expect(url.endsWith('/api/v1/events')).toBe(true);
    expect(init.method).toBe('POST');
    expect(init.keepalive).toBe(true);
    expect(JSON.parse(String(init.body))).toEqual({
      event_name: 'donate_clicked',
      discipline: 'road',
      meta: 'stars_amount=50',
    });
  });

  it('stays silent when the network is blocked or fetch is missing', async () => {
    stubFetch(() => Promise.reject(new Error('offline')));
    expect(() => postFunnelEvent('app_open')).not.toThrow();
    await Promise.resolve();

    vi.stubGlobal('fetch', undefined);
    expect(() => postFunnelEvent('app_open')).not.toThrow();
  });
});

describe('trackEvent', () => {
  it('reports the mapped funnel event for a legacy Metrika goal', () => {
    const fetchMock = stubFetch();
    trackEvent('calc_used', { discipline: 'road', telegram_id: 777 });

    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({
      event_name: 'calculate_size',
      discipline: 'road',
    });
  });

  it('reports app_open without any Metrika counter', () => {
    const fetchMock = stubFetch();
    expect(() => trackEvent('app_open')).not.toThrow();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('initYandexMetrika', () => {
  it('strips #tgWebAppData from the address bar before any hit', () => {
    const replaceState = vi.fn();
    vi.stubGlobal('window', {
      location: {
        origin: 'https://velogarage.example',
        pathname: '/mini/',
        search: '?tab=compare',
        hash: TG_HASH,
      },
      history: { replaceState },
    });

    initYandexMetrika();

    expect(replaceState).toHaveBeenCalledTimes(1);
    const cleanUrl = replaceState.mock.calls[0][2] as string;
    expect(cleanUrl).toBe(
      'https://velogarage.example/mini/?tab=compare#tgWebAppVersion=7.0',
    );
    expect(cleanUrl).not.toContain('tgWebAppData');
    expect(cleanUrl).not.toContain('777');
  });
});
