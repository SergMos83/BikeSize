/**
 * Debounced `POST /api/v1/geometry/match` for the Body Fit screen.
 *
 * Real matching engine, never a mock: the request is delayed 400 ms so slider
 * drags do not flood the backend, and any failure degrades to an empty list
 * (`Dream Bike` stays `null`) instead of blocking the calculator.
 */
import { useEffect, useState } from 'react';
import type { DreamBenchmark, MatchedBike, RiderProfile } from '../types/geometry.types';
import type { FitResult } from '../math/calculator';
import { API_URL } from '../../../shared/config/appConfig';
import {
  MATCH_URL,
  buildMatchPayload,
  toDreamBenchmark,
  toMatchedBike,
  type RawDreamBike,
  type RawMatchedBike,
} from '../services/mappers';

/** Debounce before the rider metrics are sent to the matching engine. */
export const MATCH_DEBOUNCE_MS = 400;

/** Raw `/match` response shape. */
interface RawMatchResponse {
  matches?: RawMatchedBike[];
  dream_bike?: RawDreamBike | null;
}

export interface BikeMatchesState {
  matches: MatchedBike[];
  dreamBike: DreamBenchmark | null;
  isLoadingMatches: boolean;
}

export function useBikeMatches(profile: RiderProfile, result: FitResult): BikeMatchesState {
  const [matches, setMatches] = useState<MatchedBike[]>([]);
  const [dreamBike, setDreamBike] = useState<DreamBenchmark | null>(null);
  const [isLoadingMatches, setIsLoadingMatches] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoadingMatches(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`${API_URL}${MATCH_URL}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(buildMatchPayload(profile, result)),
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as RawMatchResponse;
        setMatches((data.matches ?? []).map(toMatchedBike));
        setDreamBike(toDreamBenchmark(data.dream_bike));
      } catch {
        if (!controller.signal.aborted) {
          setMatches([]);
          setDreamBike(null);
        }
      } finally {
        if (!controller.signal.aborted) setIsLoadingMatches(false);
      }
    }, MATCH_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [profile, result]);

  return { matches, dreamBike, isLoadingMatches };
}

export default useBikeMatches;
