/**
 * Privacy-safe goal wrapper around Yandex Metrika `reachGoal`.
 *
 * Callers pass a named goal plus an optional flat record; only whitelisted keys
 * survive (`brand`, `model`, `size`, `discipline`, `mode`, `stars_amount`), so a
 * stray `telegram_id`, `username` or free-text input can never leave the app.
 * AdBlock / script blockers are a no-op: the call is wrapped in `try / catch`
 * and guarded by `typeof window.ym === 'function'`.
 */
import {
  getMetrikaCounterId,
  isMetrikaDebugEnabled,
  sendReachGoal,
  type MetrikaGoal,
  type MetrikaParams,
} from './metrika';

/** The only parameter keys allowed to reach Metrika. */
export const ALLOWED_PARAM_KEYS = [
  'brand',
  'model',
  'size',
  'discipline',
  'mode',
  'stars_amount',
] as const;

/** Longest string value kept; long free text is truncated (never expected). */
const MAX_VALUE_LENGTH = 64;

/** Anything a caller may pass; unknown keys are dropped. */
export type RawGoalParams = Record<string, string | number | null | undefined>;

/** Keeps whitelisted, non-empty values only; `undefined` when nothing is left. */
export function sanitizeParams(params?: RawGoalParams): MetrikaParams | undefined {
  if (!params) return undefined;
  const clean: MetrikaParams = {};
  for (const key of ALLOWED_PARAM_KEYS) {
    const value = params[key];
    if (typeof value === 'number') {
      if (Number.isFinite(value)) clean[key] = value;
      continue;
    }
    if (typeof value !== 'string') continue;
    const trimmed = value.trim().slice(0, MAX_VALUE_LENGTH);
    if (trimmed) clean[key] = trimmed;
  }
  return Object.keys(clean).length > 0 ? clean : undefined;
}

/**
 * Sends one anonymized goal. Never throws, never blocks the UI.
 * `?_ym_debug=1` prints the goal in the console for QA without a live counter.
 */
export function trackEvent(goal: MetrikaGoal, params?: RawGoalParams): void {
  try {
    const clean = sanitizeParams(params);
    if (isMetrikaDebugEnabled()) {
      const counterId = getMetrikaCounterId();
      console.info(
        '[ym]',
        goal,
        clean ?? {},
        counterId === null ? '(counter disabled)' : `(counter ${counterId})`,
      );
    }
    sendReachGoal(goal, clean);
  } catch {
    /* analytics must never break the UI */
  }
}

export default trackEvent;
