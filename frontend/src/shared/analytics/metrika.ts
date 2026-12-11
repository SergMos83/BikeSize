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

/** Goals shipped through `reachGoal` (funnel names are logged as-is). */
export type MetrikaGoal =
  | 'app_open'
  | 'calculate_size'
  | 'compare_frames'
  | 'slot_click'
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

/**
 * Metrika tag mirrors, tried in order: the primary host, then a jsDelivr lift.
 * A blocked / dead mirror is skipped silently — analytics never blocks the app.
 */
export const TAG_SOURCES = [
  'https://mc.yandex.ru/metrika/tag.js',
  'https://cdn.jsdelivr.net/npm/yandex-metrika-tag@1/tag.js',
] as const;

/** Address-bar keys that carry Telegram credentials and must never leave. */
const SENSITIVE_KEYS = ['tgWebAppData', 'initData', 'token', 'access_token', 'hash'];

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

/** Drops every sensitive key from a query / hash string (keeps the rest). */
function dropSensitive(params: URLSearchParams): string {
  for (const key of SENSITIVE_KEYS) params.delete(key);
  return params.toString();
}

/**
 * Rewrites the address bar without `#tgWebAppData=...` / token fragments.
 *
 * Telegram appends the whole `initData` payload to the launch hash; Metrika and
 * Webvisor read `location.href`, so the secret is dropped *before* any hit is
 * sent. The remaining `tgWebApp*` platform flags stay intact.
 */
export function stripSensitiveFragments(): string {
  if (typeof window === 'undefined') return '';
  try {
    const { origin, pathname, search, hash } = window.location;
    const cleanSearch = dropSensitive(new URLSearchParams(search));
    const rawHash = hash.replace(/^#/, '');
    const cleanHash = rawHash.includes('=') ? dropSensitive(new URLSearchParams(rawHash)) : rawHash;
    const next = `${origin}${pathname}${cleanSearch ? `?${cleanSearch}` : ''}${
      cleanHash ? `#${cleanHash}` : ''
    }`;
    const history = window.history;
    if (history && typeof history.replaceState === 'function') {
      history.replaceState(null, '', next);
    }
    return next;
  } catch {
    return '';
  }
}

/**
 * Injects the Metrika tag once. No-op in dev, without a counter id, or when
 * every mirror is blocked — the app keeps working either way.
 *
 * `onReady` runs after a successful `init`, so the caller can send the first
 * sanitized `hit` once Telegram WebApp is ready.
 */
export function initMetrika(onReady?: () => void): void {
  if (isInitialized || !isMetrikaEnabled()) return;
  const counterId = getMetrikaCounterId();
  if (counterId === null || typeof document === 'undefined') return;
  isInitialized = true;
  loadMetrikaTag(counterId, onReady);
}

/** Tries every mirror in `TAG_SOURCES` until one of them loads. */
export function loadMetrikaTag(counterId: number, onReady?: () => void): void {
  const loadMirror = (index: number): void => {
    const src = TAG_SOURCES[index];
    if (!src) return;
    try {
      const script = document.createElement('script');
      script.async = true;
      script.src = src;
      script.dataset.bikesizeYm = String(counterId);
      script.onerror = () => {
        script.remove();
        loadMirror(index + 1);
      };
      script.onload = () => {
        startCounter(counterId);
        onReady?.();
      };
      document.head.appendChild(script);
    } catch {
      /* a broken DOM must not break the render */
    }
  };

  loadMirror(0);
}

/** `ym(id, 'init', ...)` with `defer: true` and a sanitized `url`. */
function startCounter(counterId: number): void {
  const ym = getYm();
  if (!ym) return;
  try {
    ym(counterId, 'init', {
      defer: true,
      clickmap: true,
      trackLinks: true,
      accurateTrackBounce: true,
      url: sanitizeUrl(),
      referrer: cleanReferrer(),
    });
  } catch {
    /* a broken tag must not break the render */
  }
}

/** Test hook: forget that the tag was already injected. */
export function resetMetrikaForTests(): void {
  isInitialized = false;
}
