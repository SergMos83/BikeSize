import type { Discipline, Flexibility } from '../types/geometry.types';

/** Extreme height bounds (cm): outside this range multipliers clamp. */
export const MIN_HEIGHT_CM = 150;
export const MAX_HEIGHT_CM = 205;

/** Default inseam ratio used when the rider does not know their inseam (46%). */
export const INSEAM_RATIO = 0.46;

/** Available crank lengths (mm), ascending. */
export const CRANK_LENGTHS = [165, 170, 172.5, 175] as const;

/** Tolerance (mm) for "between sizes" detection around a size midpoint. */
export const SIZE_BOUNDARY_TOLERANCE_MM = 4;

/** Stack/Reach delta threshold (mm) considered "one size step" for disproportion. */
export const DISPROPORTION_STEP_MM = 15;

/**
 * Per-discipline base multipliers applied to anthropometric anchors.
 * `stackFactor` scales target stack, `reachFactor` scales target reach.
 */
export interface DisciplineProfile {
  stackFactor: number;
  reachFactor: number;
  /** Base saddle-height scaling (typically ~0.883 × inseam). */
  saddleFactor: number;
}

export const DISCIPLINE_MULTIPLIERS: Record<Discipline, DisciplineProfile> = {
  road: { stackFactor: 0.365, reachFactor: 0.275, saddleFactor: 0.883 },
  gravel: { stackFactor: 0.385, reachFactor: 0.265, saddleFactor: 0.88 },
  mtb: { stackFactor: 0.34, reachFactor: 0.31, saddleFactor: 0.87 },
  city: { stackFactor: 0.395, reachFactor: 0.29, saddleFactor: 0.884 },
};

/**
 * Flexibility modifiers applied to stack (higher = more upright stack)
 * and reach (lower = shorter reach for stiff riders).
 */
export interface FlexibilityModifier {
  stackDelta: number;
  reachDelta: number;
}

export const FLEXIBILITY_MODIFIERS: Record<Flexibility, FlexibilityModifier> = {
  low: { stackDelta: 12, reachDelta: -8 },
  medium: { stackDelta: 0, reachDelta: 0 },
  high: { stackDelta: -10, reachDelta: 6 },
};

/** Toe-overlap heuristic inputs. */
export const TOE_OVERLAP = {
  /** Shoe size (EU) at or above which overlap risk rises. */
  riskyShoeSizeEu: 43,
  /** Inseam (cm) below which compact frames raise overlap risk. */
  riskyInseamCm: 78,
} as const;
