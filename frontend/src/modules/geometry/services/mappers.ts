/**
 * Snake_case → camelCase mappers for the geometry API payloads.
 *
 * Kept free of React so the fit / compare screens only deal with the typed
 * contracts from `types/geometry.types.ts`.
 */
import type {
  CatalogFrame,
  Discipline,
  DreamBenchmark,
  MatchedBike,
  RiderProfile,
} from '../types/geometry.types';
import type { FitResult } from '../math/calculator';

/** Raw snake_case bike row from `POST /api/v1/geometry/match`. */
export interface RawMatchedBike {
  id: string;
  brand: string;
  model: string;
  size_label: string;
  stack_mm: number;
  reach_mm: number;
  ett_mm: number;
  stack_diff_mm: number;
  reach_diff_mm: number;
  fit_score: number;
  badges: string[];
}

/** Raw snake_case benchmark from the same response. */
export interface RawDreamBike {
  brand: string;
  model: string;
  size_label: string;
  stack_mm: number;
  reach_mm: number;
  price_tier: string;
}

/** Raw snake_case frame row from `GET /api/v1/geometry/frames`. */
export interface RawCatalogFrame {
  id: string;
  brand: string;
  model: string;
  discipline: Discipline;
  size_label: string;
  stack_mm: number;
  reach_mm: number;
  ett_mm: number;
  claimed_min_height_cm?: number | null;
  claimed_max_height_cm?: number | null;
  sta_deg?: number | null;
  hta_deg?: number | null;
  standover_mm?: number | null;
  wheelbase_mm?: number | null;
  /** Schema v2.0 contour fields (exact API names). */
  seat_tube_mm?: number | null;
  head_tube_mm?: number | null;
  chainstay_mm?: number | null;
  bb_drop_mm?: number | null;
  fork_rake_mm?: number | null;
  front_center_mm?: number | null;
  trail_mm?: number | null;
  wheel_size?: number | null;
  is_current_market?: boolean;
  model_year?: number | null;
}

export const MATCH_URL = '/api/v1/geometry/match';
export const FRAMES_URL = '/api/v1/geometry/frames';

/** Maps a match row onto the camelCase `MatchedBike` contract. */
export function toMatchedBike(bike: RawMatchedBike): MatchedBike {
  return {
    id: bike.id,
    brand: bike.brand,
    model: bike.model,
    sizeLabel: bike.size_label,
    stackMm: bike.stack_mm,
    reachMm: bike.reach_mm,
    ettMm: bike.ett_mm,
    stackDiffMm: bike.stack_diff_mm,
    reachDiffMm: bike.reach_diff_mm,
    fitScore: bike.fit_score,
    badges: bike.badges ?? [],
  };
}

/** Maps the dream benchmark; `null` when the server paired none. */
export function toDreamBenchmark(raw?: RawDreamBike | null): DreamBenchmark | null {
  if (!raw) return null;
  return {
    brand: raw.brand,
    model: raw.model,
    sizeLabel: raw.size_label,
    stackMm: raw.stack_mm,
    reachMm: raw.reach_mm,
    priceTier: raw.price_tier,
  };
}

/** Maps a catalog row onto `CatalogFrame` (older API rows count as current). */
export function toCatalogFrame(frame: RawCatalogFrame): CatalogFrame {
  return {
    id: frame.id,
    brand: frame.brand,
    model: frame.model,
    discipline: frame.discipline,
    sizeLabel: frame.size_label,
    stackMm: frame.stack_mm,
    reachMm: frame.reach_mm,
    ettMm: frame.ett_mm,
    claimedMinHeightCm: frame.claimed_min_height_cm ?? null,
    claimedMaxHeightCm: frame.claimed_max_height_cm ?? null,
    staDeg: frame.sta_deg ?? null,
    htaDeg: frame.hta_deg ?? null,
    standoverMm: frame.standover_mm ?? null,
    wheelbaseMm: frame.wheelbase_mm ?? null,
    headTubeLengthMm: frame.head_tube_mm ?? null,
    seatTubeLengthMm: frame.seat_tube_mm ?? null,
    chainstayMm: frame.chainstay_mm ?? null,
    bbDropMm: frame.bb_drop_mm ?? null,
    forkRakeMm: frame.fork_rake_mm ?? null,
    frontCenterMm: frame.front_center_mm ?? null,
    trailMm: frame.trail_mm ?? null,
    wheelSize: frame.wheel_size ?? null,
    isCurrentMarket: frame.is_current_market !== false,
    modelYear: frame.model_year ?? null,
  };
}

/** Maps fit output onto the `MatchRequest` payload. */
export function buildMatchPayload(profile: RiderProfile, result: FitResult) {
  return {
    discipline: profile.discipline,
    height_cm: profile.heightCm,
    inseam_cm: profile.isInseamEstimated ? 0 : profile.inseamCm,
    target_stack_mm: result.targetStackMm,
    target_reach_mm: result.targetReachMm,
    /** Keeps Velomutant / Slenderman test runs out of the clean B2B analytics. */
    is_anomaly: result.isAnomaly,
  };
}
