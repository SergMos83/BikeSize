/**
 * Session-scoped "fire once" guard for funnel events that must not repeat.
 *
 * `calculate_size` is emitted by the debounced `useCalcUsedGoal` hook; dragging a
 * slider for a minute used to fire it on every pause, so a single session could
 * out-count `app_open` and push the funnel conversion above 100 %. One
 * `sessionStorage` flag (`bikesize_calc_tracked_v1`, the same idea as the
 * `app_open` launch guard in `App.tsx`) makes the event strictly once per
 * session. Blocked storage falls back to an in-memory flag.
 */
import type { MetrikaGoal } from './metrika';
import { trackEvent } from './telemetry';
import type { RawGoalParams } from './telemetryPayload';

/** Session key of the once-per-session `calculate_size` event. */
export const CALC_TRACKED_SESSION_KEY = 'bikesize_calc_tracked_v1';

/** Stored value of a raised flag. */
export const SESSION_FLAG_VALUE = '1';

/** Minimal `sessionStorage` surface the guard needs (tests inject a fake). */
export type SessionStore = Pick<Storage, 'getItem' | 'setItem'>;

/** Fallback when `sessionStorage` is missing or throws (private / blocked). */
const memoryFlags = new Set<string>();

/** `window.sessionStorage` or `null` outside the browser / when blocked. */
export function resolveSessionStorage(): SessionStore | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

/** Reads the flag; a throwing storage degrades to the in-memory set. */
export function hasSessionFlag(
  key: string,
  store: SessionStore | null = resolveSessionStorage(),
): boolean {
  if (!store) return memoryFlags.has(key);
  try {
    return store.getItem(key) === SESSION_FLAG_VALUE;
  } catch {
    return memoryFlags.has(key);
  }
}

/** Raises the flag; a throwing storage keeps the in-memory fallback in sync. */
export function markSessionFlag(
  key: string,
  store: SessionStore | null = resolveSessionStorage(),
): void {
  if (!store) {
    memoryFlags.add(key);
    return;
  }
  try {
    store.setItem(key, SESSION_FLAG_VALUE);
  } catch {
    memoryFlags.add(key);
  }
}

export interface SessionOnceDeps {
  store?: SessionStore | null;
  track?: (name: MetrikaGoal, params?: RawGoalParams) => void;
}

/**
 * Fires `name` only when `key` is not raised yet, then raises it. Returns `true`
 * when the event was actually sent.
 */
export function trackEventOncePerSession(
  name: MetrikaGoal,
  key: string,
  params?: RawGoalParams,
  deps: SessionOnceDeps = {},
): boolean {
  const store = deps.store !== undefined ? deps.store : resolveSessionStorage();
  if (hasSessionFlag(key, store)) return false;
  markSessionFlag(key, store);
  (deps.track ?? trackEvent)(name, params);
  return true;
}

/** Clears the in-memory fallback between tests (storage is injected there). */
export function resetSessionGuardForTests(): void {
  memoryFlags.clear();
}
