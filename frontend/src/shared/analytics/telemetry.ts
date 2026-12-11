/**
 * First-party funnel telemetry + Metrika bootstrap guard.
 *
 * One UI interaction = one event from `FUNNEL_EVENTS` (the server whitelist):
 * a `keepalive` POST to `/api/v1/events` plus the matching Metrika `reachGoal`.
 * Never throws: offline, AdBlock or a dead counter are silent no-ops.
 *
 * 152-FZ: only `brand|model|size|discipline|mode|stars_amount` may leave the
 * bundle — `tgWebAppData`, `telegram_id`, `initData` and free text are dropped.
 */
import { API_URL } from '../config/appConfig';
import {
  getMetrikaCounterId,
  initMetrika,
  isMetrikaDebugEnabled,
  sendReachGoal,
  stripSensitiveFragments,
  trackHit,
  type MetrikaGoal,
} from './metrika';
import {
  buildEventBody,
  sanitizeParams,
  type RawGoalParams,
} from './telemetryPayload';

export {
  ALLOWED_PARAM_KEYS,
  buildEventBody,
  buildMeta,
  sanitizeParams,
  type RawGoalParams,
  type TelemetryEventBody,
} from './telemetryPayload';

/** The only event names `TelemetryEventIn.event_name` accepts. */
export const FUNNEL_EVENTS = [
  'app_open',
  'calculate_size',
  'compare_frames',
  'slot_click',
  'pro_mode_opened',
  'share_copied',
  'donate_clicked',
] as const;

/** Strict funnel whitelist. */
export type FunnelEventName = (typeof FUNNEL_EVENTS)[number];

/** Legacy Metrika goal → funnel event stored in SQLite. */
export const EVENT_TO_FUNNEL: Record<MetrikaGoal, FunnelEventName> = {
  app_open: 'app_open',
  calculate_size: 'calculate_size',
  compare_frames: 'compare_frames',
  slot_click: 'slot_click',
  calc_used: 'calculate_size',
  pro_mode_opened: 'pro_mode_opened',
  compare_tab_opened: 'compare_frames',
  cpa_button_click: 'slot_click',
  share_copied: 'share_copied',
  donate_clicked: 'donate_clicked',
};

/** Fire-and-forget ingestion endpoint (`POST`, `keepalive`, no body in reply). */
export const EVENTS_URL = `${API_URL}/api/v1/events`;

/** Fire-and-forget: no `await`, no error surface, `keepalive` survives a close. */
export function postFunnelEvent(name: FunnelEventName, params?: RawGoalParams): void {
  if (typeof fetch !== 'function') return;
  try {
    void fetch(EVENTS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify(buildEventBody(name, params)),
    }).catch(() => undefined);
  } catch {
    /* offline / blocked: the UI never notices */
  }
}

/**
 * Sends one anonymized goal: Metrika `reachGoal` + the mapped funnel event.
 * `?_ym_debug=1` prints the goal in the console for QA without a live counter.
 */
export function trackEvent(name: MetrikaGoal, params?: RawGoalParams): void {
  try {
    const clean = sanitizeParams(params);
    if (isMetrikaDebugEnabled()) {
      const counterId = getMetrikaCounterId();
      console.info(
        '[ym]',
        name,
        clean ?? {},
        counterId === null ? '(counter disabled)' : `(counter ${counterId})`,
      );
    }
    sendReachGoal(name, clean);
    postFunnelEvent(EVENT_TO_FUNNEL[name], params);
  } catch {
    /* analytics must never break the UI */
  }
}

/** Runs `callback` once Telegram WebApp carries its `initData` (or at once). */
function whenTelegramReady(callback: () => void): void {
  const telegram = (
    window as Window & {
      Telegram?: {
        WebApp?: { initData?: string; onEvent?: (event: string, fn: () => void) => void };
      };
    }
  ).Telegram?.WebApp;
  if (!telegram || telegram.initData) {
    callback();
    return;
  }
  let fired = false;
  const fire = (): void => {
    if (fired) return;
    fired = true;
    callback();
  };
  try {
    telegram.onEvent?.('viewportChanged', fire);
  } catch {
    /* old clients fall through to the timeout below */
  }
  window.setTimeout(fire, 3000);
}

/**
 * Boots the counter: strips the Telegram launch hash first, then sends exactly
 * one sanitized pageview once the tag and the WebApp are both ready.
 */
export function initYandexMetrika(): void {
  stripSensitiveFragments();
  let firstHitSent = false;
  initMetrika(() => {
    whenTelegramReady(() => {
      if (firstHitSent) return;
      firstHitSent = true;
      trackHit();
    });
  });
}
