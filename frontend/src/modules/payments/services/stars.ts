import type { StarsDonationOutcome } from '../types/payments.types';
import { isValidStarAmount, requestStarsInvoice, type StarsRequestOptions } from './invoice';
import { openInvoiceLink, openInvoiceSheet, readInitData, readTelegramWebApp } from './webAppBridge';

/**
 * Telegram Stars (XTR) donation flow.
 *
 * Entry point of the support block: it guards the environment, asks the backend
 * for an invoice link (`invoice.ts`) and opens the native payment sheet through
 * the WebApp bridge (`webAppBridge.ts`).
 *
 * Never rejects — every branch maps onto `StarsDonationOutcome`, so the UI can
 * render exactly one status banner per tap.
 */

/**
 * Runs one donation: `outside_telegram`, `unsupported_client` and `error` are
 * detected before any sheet is shown; the rest comes from the payment sheet.
 */
export async function openStarsDonation(
  amountStars: number,
  options: StarsRequestOptions = {},
): Promise<StarsDonationOutcome> {
  if (!isValidStarAmount(amountStars)) {
    return 'error';
  }

  const webApp = readTelegramWebApp();
  if (webApp === null) {
    // Plain desktop browser: `window.Telegram` is never injected there.
    return 'outside_telegram';
  }

  const canOpenInvoice = typeof webApp.openInvoice === 'function';
  const canOpenTelegramLink = typeof webApp.openTelegramLink === 'function';
  if (!canOpenInvoice && !canOpenTelegramLink) {
    // `initData` still proves we are inside Telegram (a webview that loaded the
    // client script partially), so claiming "outside Telegram" would be wrong.
    return readInitData(webApp) === undefined ? 'outside_telegram' : 'unsupported_client';
  }

  let invoiceUrl: string;
  try {
    invoiceUrl = await requestStarsInvoice(amountStars, options);
  } catch {
    return 'error';
  }

  return canOpenInvoice ? openInvoiceSheet(webApp, invoiceUrl) : openInvoiceLink(webApp, invoiceUrl);
}

export {
  STARS_MAX_AMOUNT,
  STARS_MIN_AMOUNT,
  STARS_REQUEST_TIMEOUT_MS,
  StarsError,
  isValidStarAmount,
  requestStarsInvoice,
} from './invoice';
export type { StarsErrorCode, StarsFetch, StarsRequestOptions } from './invoice';
