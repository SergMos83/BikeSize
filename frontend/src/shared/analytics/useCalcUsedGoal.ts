/**
 * `calculate_size` goal: fired once the rider stops fiddling with height /
 * inseam / discipline for `2 500 ms` — and only once per session, so slider
 * drags never inflate the funnel conversion above 100 %. The default profile
 * rendered on first paint is not a calculation, so it is never tracked.
 */
import { useEffect, useRef } from 'react';
import type { RiderProfile } from '../../modules/geometry/types/geometry.types';
import {
  CALC_TRACKED_SESSION_KEY,
  hasSessionFlag,
  trackEventOncePerSession,
} from './sessionGuard';

/** Debounce window before a slider drag counts as one calculation. */
export const CALC_USED_DEBOUNCE_MS = 2500;

/** Stable fingerprint of the tracked inputs (pro-mode extras are excluded). */
function fingerprint(profile: RiderProfile): string {
  return [
    profile.discipline,
    Math.round(profile.heightCm),
    profile.isInseamEstimated ? 'est' : profile.inseamCm,
  ].join('|');
}

export function useCalcUsedGoal(profile: RiderProfile): void {
  const signature = fingerprint(profile);
  const lastTracked = useRef(signature);

  useEffect(() => {
    if (lastTracked.current === signature) return;
    if (hasSessionFlag(CALC_TRACKED_SESSION_KEY)) {
      lastTracked.current = signature;
      return;
    }
    const timer = window.setTimeout(() => {
      lastTracked.current = signature;
      trackEventOncePerSession('calculate_size', CALC_TRACKED_SESSION_KEY, {
        discipline: profile.discipline,
        mode: profile.isInseamEstimated ? 'estimated_inseam' : 'manual_inseam',
      });
    }, CALC_USED_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [signature, profile.discipline, profile.isInseamEstimated]);
}

export default useCalcUsedGoal;

