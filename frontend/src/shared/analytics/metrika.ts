/**
 * Yandex Metrika bootstrap, hardened for 152-FZ and Telegram Mini App rules.
 *
 * Three hard rules live here:
 * 1. The tag loads only in a production build *and* only when
 *    `VITE_YM_COUNTER_ID` is a plain numeric id (dev / missing id = disabled).
 * 2. Every URL handed to Metrika is rebuilt as `origin + pathname`, so the
 *    Telegram launch hash (`#tgWebAppData=...`) and any query string never
 *    reach Metrika logs or Webvisor.
 * 3. Nothing personal (`initData`, `telegram_id`, names) is ever sent.
 */
import { readEnvString } from '../config/appConfig';

/** Goals shipped through `reachGoal`. */
export type MetrikaGoal =
  | 'calc_used'
  | 'pro_mode_opened'
  | 'compare_tab_opened'
  | 'cpa_button_click'
  | 'share_copied'
  | 'donate_clicked';

/** Values allowed inside a `reachGoal` params object. */
export type MetrikaParams = Record<string, string | number>;

/** Minimal typing of the Metrika JS API (`window.ym`). */
export type YandexMetrikaApi = (counterId: number, action: string, ...args: unknown[]) => void;

/** Counter ids are numeric only; anything else means "analytics disabled". */
const COUNTER_ID_PATTERN = /^\d{4,12}$/;

const TAG_SRC = 'https://mc.yandex.ru/metrika/tag.js';

let isInitialized = false;

/** Parsed counter id, or `null` when unset / malformed. */
export function getMetrikaCounterId(
  raw: string = readEnvString('VITE_YM_COUNTER_ID'),
): number | null {
  const trimmed = raw.trim();
  return COUNTER_ID_PATTERN.test(trimmed) ? Number(trimmed) : null;
}

/** `true` only for a production build with a valid counter id. */
export function isMetrikaEnabled(): boolean {
  return import.meta.env.PROD === true && getMetrikaCounterId() !== null;
}

/** Live Metrika API, or `undefined` when the tag is absent (dev, AdBlock). */
export function getYm(): YandexMetrikaApi | undefined {
  if (typeof window === 'undefined') return undefined;
  const ym = (window as Window & { ym?: YandexMetrikaApi }).ym;
  return typeof ym === 'function' ? ym : undefined;
}

/**
 * `origin + pathname` of the current page.
 * The Telegram `#tgWebAppData=...` hash and any query string are dropped here.
 */
export function sanitizeUrl(): string {
  if (typeof window === 'undefined') return '';
  try {
    const { origin, pathname } = window.location;
    return `${origin}${pathname}`;
  } catch {
    return '';
  }
}

/** Whether QA console logging (`?_ym_debug=1`) is requested. */
export function isMetrikaDebugEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return new URLSearchParams(window.location.search).get('_ym_debug') === '1';
  } catch {
    return false;
  }
}

/** Low-level call; swallows everything so a blocked tag can never throw. */
function ymCall(action: 'hit' | 'reachGoal', target: string, params?: MetrikaParams): boolean {
  const counterId = getMetrikaCounterId();
  if (counterId === null) return false;
  const ym = getYm();
  if (!ym) return false;
  try {
    if (params) ym(counterId, action, target, params);
    else ym(counterId, action, target);
    return true;
  } catch {
    return false;
  }
}

/** Sends one goal; `false` when analytics is disabled or blocked. */
export function sendReachGoal(goal: MetrikaGoal, params?: MetrikaParams): boolean {
  return ymCall('reachGoal', goal, params);
}

/** Virtual pageview for SPA navigation; the hash is always stripped. */
export function trackHit(path?: string): boolean {
  const target = path ?? sanitizeUrl();
  return ymCall('hit', target.split('#')[0]);
}

/** Referrer without its hash — Telegram tokens are never forwarded. */
function cleanReferrer(): string | undefined {
  if (typeof document === 'undefined') return undefined;
  const referrer = document.referrer.split('#')[0];
  return referrer || undefined;
}

/**
 * Injects the Metrika tag once. No-op in dev, without a counter id, or when a
 * script blocker removes `mc.yandex.ru` — the app keeps working either way.
 */
export function initMetrika(): void {
  if (isInitialized || !isMetrikaEnabled()) return;
  const counterId = getMetrikaCounterId();
  if (counterId === null || typeof document === 'undefined') return;
  isInitialized = true;
  try {
    const script = document.createElement('script');
    script.async = true;
    script.src = TAG_SRC;
    script.dataset.bikesizeYm = String(counterId);
    script.onload = () => {
      const ym = getYm();
      if (!ym) return;
      try {
        ym(counterId, 'init', {
          clickmap: true,
          trackLinks: true,
          accurateTrackBounce: true,
          webvisor: true,
          url: sanitizeUrl(),
          referrer: cleanReferrer(),
        });
      } catch {
        /* a broken tag must not break the render */
      }
    };
    document.head.appendChild(script);
  } catch {
    isInitialized = false;
  }
}
