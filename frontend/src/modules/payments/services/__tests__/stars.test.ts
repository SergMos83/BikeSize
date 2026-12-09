import { afterEach, describe, expect, it } from 'vitest';
import {
  StarsError,
  openStarsDonation,
  requestStarsInvoice,
  type StarsFetch,
} from '../stars';

/**
 * Unit tests of the Telegram Stars donation service.
 *
 * The module reads `window.Telegram` and `fetch` from `globalThis`, so the Node
 * test runner can drive every branch — inside Telegram, plain browser, older
 * client without `openInvoice`, backend failures — without a DOM.
 */

const ENDPOINT = 'https://api.test/api/v1/payments/create-invoice';
const INVOICE_LINK = 'https://t.me/$invoice-test';

/** Minimal `fetch` stub answering with `payload` and `status`. */
function stubFetch(payload: unknown, status = 200): StarsFetch {
  return async () => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload,
  });
}

/** Installs a WebApp-like object as `globalThis.Telegram.WebApp`. */
function setWebApp(webApp: unknown): void {
  (globalThis as unknown as { Telegram?: unknown }).Telegram = { WebApp: webApp };
}

function clearWebApp(): void {
  delete (globalThis as unknown as { Telegram?: unknown }).Telegram;
}

describe('requestStarsInvoice', () => {
  it('posts the amount and returns the invoice link', async () => {
    let body = '';
    const fetchImpl: StarsFetch = async (_url, init) => {
      body = init?.body ?? '';
      return { ok: true, status: 200, json: async () => ({ invoiceLink: INVOICE_LINK }) };
    };

    await expect(
      requestStarsInvoice(50, { endpoint: ENDPOINT, fetchImpl }),
    ).resolves.toBe(INVOICE_LINK);
    expect(JSON.parse(body)).toEqual({ amount: 50 });
  });

  it('rejects amounts outside the 1..2500 grid without calling the network', async () => {
    let called = false;
    const fetchImpl: StarsFetch = async () => {
      called = true;
      return { ok: true, status: 200, json: async () => ({ invoiceLink: INVOICE_LINK }) };
    };

    await expect(requestStarsInvoice(0, { endpoint: ENDPOINT, fetchImpl })).rejects.toBeInstanceOf(
      StarsError,
    );
    await expect(
      requestStarsInvoice(2501, { endpoint: ENDPOINT, fetchImpl }),
    ).rejects.toMatchObject({ code: 'STARS_INVALID_AMOUNT' });
    expect(called).toBe(false);
  });

  it('maps a non-2xx answer onto STARS_SERVER_ERROR', async () => {
    await expect(
      requestStarsInvoice(25, { endpoint: ENDPOINT, fetchImpl: stubFetch({}, 503) }),
    ).rejects.toMatchObject({ code: 'STARS_SERVER_ERROR' });
  });

  it('rejects a payload without a usable invoiceLink', async () => {
    await expect(
      requestStarsInvoice(25, { endpoint: ENDPOINT, fetchImpl: stubFetch({ link: 'x' }) }),
    ).rejects.toMatchObject({ code: 'STARS_INVALID_RESPONSE' });
  });
});

describe('openStarsDonation', () => {
  afterEach(() => clearWebApp());

  it('reports outside_telegram in a plain browser', async () => {
    await expect(openStarsDonation(50, { endpoint: ENDPOINT, fetchImpl: stubFetch({}) })).resolves.toBe(
      'outside_telegram',
    );
  });

  it('opens the native invoice sheet and resolves with paid', async () => {
    let openedUrl = '';
    setWebApp({
      initData: 'auth_date=1',
      openInvoice: (url: string, callback?: (status: string) => void) => {
        openedUrl = url;
        callback?.('paid');
      },
    });

    await expect(
      openStarsDonation(150, {
        endpoint: ENDPOINT,
        fetchImpl: stubFetch({ invoiceLink: INVOICE_LINK }),
      }),
    ).resolves.toBe('paid');
    expect(openedUrl).toBe(INVOICE_LINK);
  });

  it('passes cancelled from the payment sheet through', async () => {
    setWebApp({
      initData: 'auth_date=1',
      openInvoice: (_url: string, callback?: (status: string) => void) => callback?.('cancelled'),
    });

    await expect(
      openStarsDonation(25, {
        endpoint: ENDPOINT,
        fetchImpl: stubFetch({ invoiceLink: INVOICE_LINK }),
      }),
    ).resolves.toBe('cancelled');
  });

  it('falls back to openTelegramLink on clients without openInvoice', async () => {
    let openedUrl = '';
    setWebApp({
      initData: 'auth_date=1',
      openTelegramLink: (url: string) => {
        openedUrl = url;
      },
    });

    await expect(
      openStarsDonation(50, {
        endpoint: ENDPOINT,
        fetchImpl: stubFetch({ invoiceLink: INVOICE_LINK }),
      }),
    ).resolves.toBe('pending');
    expect(openedUrl).toBe(INVOICE_LINK);
  });

  it('reports unsupported_client when the client exposes no payment API', async () => {
    setWebApp({ initData: 'auth_date=1' });
    await expect(openStarsDonation(50, { endpoint: ENDPOINT })).resolves.toBe('unsupported_client');
  });

  it('reports error when the invoice request fails', async () => {
    setWebApp({ initData: 'auth_date=1', openInvoice: () => undefined });
    const failingFetch: StarsFetch = async () => {
      throw new Error('offline');
    };

    await expect(
      openStarsDonation(50, { endpoint: ENDPOINT, fetchImpl: failingFetch }),
    ).resolves.toBe('error');
  });
});
