import { CREATE_INVOICE_URL } from '../../../shared/config/appConfig';

/**
 * Stars invoice HTTP client.
 *
 * The browser never touches the Bot API: it asks the backend
 * (`POST /api/v1/payments/create-invoice`) for an invoice link and hands that
 * link to `Telegram.WebApp.openInvoice` (see `webAppBridge.ts`), so the bot
 * token never reaches the client.
 *
 * Every failure becomes a typed `StarsError`, so the UI can render one calm
 * Russian line instead of an unhandled rejection.
 */

/** Telegram's minimum amount for a Stars invoice. */
export const STARS_MIN_AMOUNT = 1;

/** Telegram's maximum amount for a Stars invoice. */
export const STARS_MAX_AMOUNT = 2500;

/** Invoice request timeout: the payment sheet must feel instant. */
export const STARS_REQUEST_TIMEOUT_MS = 8000;

/** Why the Stars flow could not finish; mapped to UI copy by the caller. */
export type StarsErrorCode =
  | 'STARS_INVALID_AMOUNT'
  | 'STARS_NETWORK_ERROR'
  | 'STARS_TIMEOUT'
  | 'STARS_SERVER_ERROR'
  | 'STARS_INVALID_RESPONSE';

/** Typed, user-explainable failure of the Stars flow. */
export class StarsError extends Error {
  readonly code: StarsErrorCode;

  constructor(code: StarsErrorCode, message: string) {
    super(message);
    this.name = 'StarsError';
    this.code = code;
  }
}

/** Minimal `Response` surface used here (the browser `fetch` result fits it). */
export interface StarsResponse {
  readonly ok: boolean;
  readonly status: number;
  json: () => Promise<unknown>;
}

/** Minimal `fetch` surface; lets tests inject a stub instead of the network. */
export type StarsFetch = (
  input: string,
  init?: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    signal?: AbortSignal;
  },
) => Promise<StarsResponse>;

/** Optional seams for tests and non-browser runtimes. */
export interface StarsRequestOptions {
  /** Full endpoint override; defaults to the configured `create-invoice` URL. */
  readonly endpoint?: string;
  /** `fetch` override — the Node test runner has no browser request stack. */
  readonly fetchImpl?: StarsFetch;
  /** Timeout override in ms; defaults to `STARS_REQUEST_TIMEOUT_MS`. */
  readonly timeoutMs?: number;
}

/**
 * Requests an invoice link for `amountStars`.
 *
 * @param amountStars Integer amount, `1…2500` (validated before any request).
 * @throws {StarsError} on an invalid amount, offline, timeout, non-2xx answer or
 *   a payload without `invoiceLink`.
 */
export async function requestStarsInvoice(
  amountStars: number,
  options: StarsRequestOptions = {},
): Promise<string> {
  assertValidAmount(amountStars);

  const endpoint = (options.endpoint ?? CREATE_INVOICE_URL).trim();
  const fetchImpl = options.fetchImpl ?? readGlobalFetch();
  if (fetchImpl === undefined) {
    throw new StarsError('STARS_NETWORK_ERROR', 'В этом окружении нет доступа к сети.');
  }

  const timeoutMs = normalizeTimeout(options.timeoutMs);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  let response: StarsResponse;
  try {
    response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: amountStars }),
      signal: controller.signal,
    });
  } catch {
    if (controller.signal.aborted) {
      throw new StarsError('STARS_TIMEOUT', `Сервис оплаты не ответил за ${timeoutMs} мс.`);
    }
    throw new StarsError('STARS_NETWORK_ERROR', 'Не удалось связаться с сервисом оплаты.');
  } finally {
    clearTimeout(timeoutId);
  }

  if (!response.ok) {
    throw new StarsError('STARS_SERVER_ERROR', `Сервис оплаты вернул ошибку ${response.status}.`);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new StarsError('STARS_INVALID_RESPONSE', 'Сервис оплаты вернул некорректный ответ.');
  }

  const invoiceUrl = readInvoiceUrl(payload);
  if (invoiceUrl === null) {
    throw new StarsError('STARS_INVALID_RESPONSE', 'В ответе сервиса оплаты нет ссылки на счёт.');
  }
  return invoiceUrl;
}

/** `true` for integer amounts inside Telegram's `1…2500` bounds. */
export function isValidStarAmount(amountStars: number): boolean {
  return (
    Number.isInteger(amountStars) &&
    amountStars >= STARS_MIN_AMOUNT &&
    amountStars <= STARS_MAX_AMOUNT
  );
}

function assertValidAmount(amountStars: number): void {
  if (!isValidStarAmount(amountStars)) {
    throw new StarsError(
      'STARS_INVALID_AMOUNT',
      `Количество звёзд должно быть целым числом от ${STARS_MIN_AMOUNT} до ${STARS_MAX_AMOUNT}.`,
    );
  }
}

/** The backend answers `{ "invoiceLink": string }`; anything else is a break. */
function readInvoiceUrl(payload: unknown): string | null {
  if (typeof payload !== 'object' || payload === null) {
    return null;
  }
  const invoiceUrl = (payload as { invoiceLink?: unknown }).invoiceLink;
  if (typeof invoiceUrl !== 'string') {
    return null;
  }
  const trimmed = invoiceUrl.trim();
  return trimmed.startsWith('https://') ? trimmed : null;
}

/** `fetch` of the current runtime, bound to `globalThis` (unbound fetch throws). */
function readGlobalFetch(): StarsFetch | undefined {
  const scope = globalThis as unknown as Record<string, unknown>;
  const candidate = scope.fetch;
  return typeof candidate === 'function' ? (candidate as StarsFetch).bind(globalThis) : undefined;
}

function normalizeTimeout(timeoutMs: number | undefined): number {
  if (timeoutMs === undefined || !Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    return STARS_REQUEST_TIMEOUT_MS;
  }
  return timeoutMs;
}
