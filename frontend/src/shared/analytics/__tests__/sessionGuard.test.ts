/**
 * Once-per-session `calculate_size` guard (slider drags must not inflate the
 * funnel conversion above 100 %).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CALC_TRACKED_SESSION_KEY,
  SESSION_FLAG_VALUE,
  markSessionFlag,
  resetSessionGuardForTests,
  trackEventOncePerSession,
  type SessionStore,
} from '../sessionGuard';
import { EVENT_TO_FUNNEL } from '../telemetry';

type MemoryStore = SessionStore & { map: Map<string, string> };

/** In-memory stand-in of `sessionStorage`. */
function memoryStore(): MemoryStore {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

beforeEach(() => {
  resetSessionGuardForTests();
});

describe('calculate_size — once per session', () => {
  it('emits a single event despite multiple slider updates', () => {
    const store = memoryStore();
    const track = vi.fn();
    const first = { discipline: 'gravel', mode: 'manual_inseam' };

    expect(
      trackEventOncePerSession('calculate_size', CALC_TRACKED_SESSION_KEY, first, {
        store,
        track,
      }),
    ).toBe(true);

    // Three more debounced slider pauses in the same session.
    for (const discipline of ['gravel', 'road', 'mtb']) {
      expect(
        trackEventOncePerSession(
          'calculate_size',
          CALC_TRACKED_SESSION_KEY,
          { discipline, mode: 'manual_inseam' },
          { store, track },
        ),
      ).toBe(false);
    }

    expect(track).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith('calculate_size', first);
    expect(store.map.get(CALC_TRACKED_SESSION_KEY)).toBe(SESSION_FLAG_VALUE);
  });

  it('stays silent when a previous visit of the tab already raised the flag', () => {
    const store = memoryStore();
    const track = vi.fn();
    markSessionFlag(CALC_TRACKED_SESSION_KEY, store);

    expect(
      trackEventOncePerSession('calculate_size', CALC_TRACKED_SESSION_KEY, undefined, {
        store,
        track,
      }),
    ).toBe(false);
    expect(track).not.toHaveBeenCalled();
  });

  it('falls back to an in-memory guard when sessionStorage is blocked', () => {
    const track = vi.fn();
    const deps = { store: null, track };

    expect(trackEventOncePerSession('calculate_size', CALC_TRACKED_SESSION_KEY, undefined, deps)).toBe(
      true,
    );
    expect(trackEventOncePerSession('calculate_size', CALC_TRACKED_SESSION_KEY, undefined, deps)).toBe(
      false,
    );
    expect(track).toHaveBeenCalledTimes(1);

    resetSessionGuardForTests();
    expect(trackEventOncePerSession('calculate_size', CALC_TRACKED_SESSION_KEY, undefined, deps)).toBe(
      true,
    );
  });

  it('keeps the backend funnel name identical to the Metrika goal', () => {
    expect(EVENT_TO_FUNNEL.calculate_size).toBe('calculate_size');
    expect(CALC_TRACKED_SESSION_KEY).toBe('bikesize_calc_tracked_v1');
  });
});
