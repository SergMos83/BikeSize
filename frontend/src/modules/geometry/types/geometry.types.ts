/** Supported bike disciplines. */
export type Discipline = 'road' | 'gravel' | 'mtb' | 'city';

/** UI v2 input depth of the Body Fit tab (`Pro` unlocks the extra metrics). */
export type FitMode = 'basic' | 'pro';

/** Pro-mode flexibility buckets. */
export type Flexibility = 'low' | 'medium' | 'high';

/**
 * Riding posture preset.
 *
 * Completely independent of the Pro-mode `flexibility`: `Спорт` / `Баланс` /
 * `Комфорт` are visible for every rider and contribute their own stack / reach
 * correction. The `pro_peloton` (`⚡ Профи`) preset exists only while
 * `Pro-режим` is on and switches to the WorldTour regression targets.
 */
export type Posture = 'pro_peloton' | 'sport' | 'balance' | 'comfort';

/** Available crank lengths (mm). */
export type CrankLength = 165 | 170 | 172.5 | 175;

/**
 * Anthropometric input for the fit engine.
 * `inseamCm = 0` combined with `isInseamEstimated` triggers the 46% auto-estimate.
 */
export interface RiderProfile {
  discipline: Discipline;
  heightCm: number;
  inseamCm: number;
  isInseamEstimated: boolean;
  /** Always-visible posture preset (`Баланс` when unset). */
  posture?: Posture;
  /**
   * User override of the recommended crank length (150–180 mm, 2.5 mm step).
   * Unset = the anthropometric recommendation of `pickCrankLength(inseam)`.
   */
  selectedCrankMm?: number;
  /** Pro-mode optional fields. */
  flexibility?: Flexibility;
  armSpanCm?: number;
  shoeSizeEu?: number;
}

/** Warning / advisory codes surfaced to the UI. */
export type FitWarningCode =
  | 'EXTREME_HEIGHT'
  | 'DISPROPORTION_REACH_PRIORITY'
  | 'ESTIMATED_INSEAM'
  | 'ANOMALY_PROPORTIONS';

/** Result of the client-side fit calculation. */
export interface FitCalculationResult {
  recommendedSizeLabel: string;
  /** Populated when the target sits on a size boundary (±4 mm). */
  secondarySizeLabel?: string;
  targetStackMm: number;
  targetReachMm: number;
  /** Recommended crank, or the rider's override (150–180 mm). */
  crankLengthMm: number;
  toeOverlapRisk: boolean;
  warnings: FitWarningCode[];
  /** Extreme (Velomutant / Slenderman) proportions — excluded from B2B analytics. */
  isAnomaly: boolean;
}

/** Frame geometry record mirroring the backend schema. */
export interface FrameGeometry {
  id?: string;
  brand: string;
  model: string;
  discipline: Discipline;
  sizeLabel: string;
  stackMm: number;
  reachMm: number;
  ettMm: number;
  claimedMinHeightCm: number;
  claimedMaxHeightCm: number;
  staDeg?: number;
  htaDeg?: number;
  standoverMm?: number;
  wheelbaseMm?: number;
  headTubeLengthMm?: number | null;
  seatTubeLengthMm?: number | null;
  chainstayMm?: number | null;
  bbDropMm?: number | null;
  /** Fork rake (`fork_rake_mm`); the legacy fork offset. */
  forkRakeMm?: number | null;
  /** Front centre (`front_center_mm`) — derived when the DB row is null. */
  frontCenterMm?: number | null;
  trailMm?: number | null;
  /** Wheel size in inches (`29`, `27.5`) when the catalog knows it. */
  wheelSize?: number | null;
  isDreamBenchmark?: boolean;
  /** Backend flag kept in snake_case: `false` marks archive / secondary-market frames. */
  is_current_market: boolean;
  model_year?: number | null;
}

/** Frame-to-frame delta + "Try on me" scoring output. */
export interface FrameComparisonResult {
  stackDeltaMm: number;
  reachDeltaMm: number;
  /** Aggregate fit score 0–100 when a rider profile is supplied. */
  fitScore?: number;
  feelNotes: string[];
}

/** One ranked candidate frame returned by `POST /match`. */
export interface MatchedBike {
  id: string;
  brand: string;
  model: string;
  sizeLabel: string;
  stackMm: number;
  reachMm: number;
  ettMm: number;
  stackDiffMm: number;
  reachDiffMm: number;
  fitScore: number;
  badges: string[];
}

/** Closest Dream Bike benchmark paired with the match response. */
export interface DreamBenchmark {
  brand: string;
  model: string;
  sizeLabel: string;
  stackMm: number;
  reachMm: number;
  priceTier: string;
}

/** Payload returned by the matching engine. */
export interface MatchResponse {
  matches: MatchedBike[];
  dreamBike: DreamBenchmark | null;
}

/** Self-contained frame record for the "Explain the frame" / "Compare" tabs. */
export interface CatalogFrame {
  id: string;
  brand: string;
  model: string;
  discipline: Discipline;
  sizeLabel: string;
  stackMm: number;
  reachMm: number;
  ettMm: number;
  claimedMinHeightCm: number | null;
  claimedMaxHeightCm: number | null;
  staDeg: number | null;
  htaDeg: number | null;
  /** Full DB geometry: `null`/absent rows are hidden in the comparison table. */
  standoverMm?: number | null;
  wheelbaseMm?: number | null;
  /** Not stored in the current DB yet — the tubular solver falls back cleanly. */
  headTubeLengthMm?: number | null;
  seatTubeLengthMm?: number | null;
  chainstayMm?: number | null;
  bbDropMm?: number | null;
  /** Fork rake (`fork_rake_mm`); the legacy fork offset. */
  forkRakeMm?: number | null;
  /** Front centre (`front_center_mm`) — derived when the DB row is null. */
  frontCenterMm?: number | null;
  trailMm?: number | null;
  wheelSize?: number | null;
  /** `false` renders the neutral «Архив / Вторичка» badge in the catalog. */
  isCurrentMarket: boolean;
  modelYear: number | null;
}

/**
 * One `brand + model + model_year` family: every size of the same bike.
 * The cascading «Бренд → Модель (год)» picker selects a family, the big size
 * stepper then walks through `sizes` (ascending by stack).
 */
export interface FrameFamily {
  /** `${brand}|${model}|${modelYear}` — stable key for selects / state. */
  key: string;
  brand: string;
  model: string;
  modelYear: number | null;
  discipline: Discipline;
  isCurrentMarket: boolean;
  sizes: CatalogFrame[];
}

/** Plain-language breakdown of a single frame geometry. */
export interface FrameExplanation {
  realHeightRangeCm: [number, number];
  strRatio: number;
  postureVerdict: string;
  marketingNote: string;
}

/** Two-frame delta summary rendered side by side. */
export interface FrameComparisonSummary {
  stackDeltaMm: number;
  reachDeltaMm: number;
  feelVerdict: string;
  riderFitVerdict: string | null;
  /** Which contour is closer to the rider targets (`tie` within 5 mm). */
  betterFrame: 'a' | 'b' | 'tie';
}
