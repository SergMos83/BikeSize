import type { StarsDonationOutcome, StarsPaymentStatus } from '../types/payments.types';

/**
 * Telegram WebApp bridge of the donation flow.
 *
 * `window.Telegram` is read structurally through `globalThis`, so the same code
 * works in a browser, inside the client and in the Node test runner (which has
 * no `window` at all).
 */

/** Structural view of the WebApp methods the donation flow relies on. */
export interface InvoiceWebApp {
  initData?: string;
  openInvoice?: (url: string, callback?: (status: string) => void) => unknown;
  openTelegramLink?: (url: string) => unknown;
}

/** Reads `window.Telegram.WebApp` structurally; `null` outside Telegram. */
export function readTelegramWebApp(): InvoiceWebApp | null {
  const scope = globalThis as unknown as {
    readonly Telegram?: { readonly WebApp?: unknown };
  };
  const webApp: unknown = scope.Telegram?.WebApp;
  if (typeof webApp !== 'object' || webApp === null) {
    return null;
  }
  return webApp as InvoiceWebApp;
}

/** `initData` of the current user, or `undefined` when the client sent none. */
export function readInitData(webApp: InvoiceWebApp): string | undefined {
  const initData = webApp.initData;
  return typeof initData === 'string' && initData.trim() !== '' ? initData : undefined;
}

/**
 * Opens the invoice sheet and resolves with the terminal status.
 *
 * Bot API 8.x clients also return a promise from `openInvoice`, older ones only
 * call the callback; both paths are handled and the first answer wins.
 */
export function openInvoiceSheet(
  webApp: InvoiceWebApp,
  invoiceUrl: string,
): Promise<StarsDonationOutcome> {
  const openInvoice = webApp.openInvoice;
  if (typeof openInvoice !== 'function') {
    return Promise.resolve<StarsDonationOutcome>('failed');
  }

  return new Promise<StarsDonationOutcome>((resolve) => {
    let settled = false;
    const finish = (outcome: StarsDonationOutcome): void => {
      if (settled) {
        return;
      }
      settled = true;
      resolve(outcome);
    };

    try {
      const result = openInvoice(invoiceUrl, (status) => finish(normalizeStatus(status)));
      if (isPromiseLike(result)) {
        void Promise.resolve(result).then(
          (status) => finish(normalizeStatus(status)),
          () => finish('failed'),
        );
      }
    } catch {
      finish('failed');
    }
  });
}

/**
 * Fallback for clients without `openInvoice`: the fetched `https://t.me/$…`
 * link is handed to the Telegram client, which shows its own payment screen.
 * The mini app cannot observe that payment, hence the calm `pending` outcome.
 */
export function openInvoiceLink(webApp: InvoiceWebApp, invoiceUrl: string): StarsDonationOutcome {
  const openTelegramLink = webApp.openTelegramLink;
  if (typeof openTelegramLink !== 'function') {
    return 'failed';
  }
  try {
    const result = openTelegramLink(invoiceUrl);
    if (isPromiseLike(result)) {
      void Promise.resolve(result).catch(() => undefined);
    }
    return 'pending';
  } catch {
    return 'failed';
  }
}

function normalizeStatus(rawStatus: unknown): StarsPaymentStatus {
  switch (rawStatus) {
    case 'paid':
    case 'cancelled':
    case 'failed':
    case 'pending':
      return rawStatus;
    default:
      return 'failed';
  }
}

function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const then = (value as { then?: unknown }).then;
  return typeof then === 'function';
}
