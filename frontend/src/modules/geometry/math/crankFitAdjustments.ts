/**
 * User-adjustable crank length (150–180 mm) → dynamic fit compensation.
 *
 * `deltaMm = selected − recommended`. A shorter crank raises the saddle by
 * exactly `|delta|` (knee extension at bottom dead centre stays the same) and
 * grows the saddle-to-bar drop by the same amount. Raising the saddle along the
 * ~73.5° seat tube also moves the hip slightly rearward, so the effective reach
 * target grows by ≈ 0.3 × saddle delta.
 */
export const CRANK_MIN_MM = 150;
export const CRANK_MAX_MM = 180;
export const CRANK_STEP_MM = 2.5;
export const CRANK_PRESETS_MM: readonly number[] = [160, 165, 170, 172.5, 175];
/** Reach compensation factor of the raised saddle (≈ cos 73.5°). */
export const CRANK_REACH_FACTOR = 0.3;

/** Result of one crank-length override, ready for the UI and the calculator. */
export interface CrankFitAdjustments {
  recommendedCrankMm: number;
  selectedCrankMm: number;
  /** `selectedCrankMm − recommendedCrankMm` (negative = shorter crank). */
  deltaMm: number;
  isModified: boolean;
  /** Saddle height after the crank compensation (`base − delta`). */
  saddleHeightMm: number;
  saddleDeltaMm: number;
  dropDeltaMm: number;
  effectiveReachDeltaMm: number;
  tips: readonly string[];
}

/** Rounds to the 2.5 mm step and clamps into the 150–180 mm range. */
export function clampCrankMm(value: number): number {
  const rounded = Math.round(value / CRANK_STEP_MM) * CRANK_STEP_MM;
  const clamped = Math.min(CRANK_MAX_MM, Math.max(CRANK_MIN_MM, rounded));
  return Math.round(clamped * 10) / 10;
}

/** `172.5` → `172.5`, `170` → `170`. */
export function formatCrankMm(value: number): string {
  return `${Math.round(value * 10) / 10}`;
}

/** Russian biomechanical tips; an empty list when the crank is the recommended one. */
export function buildCrankTips(recommendedCrankMm: number, selectedCrankMm: number): string[] {
  const delta = Math.round((selectedCrankMm - recommendedCrankMm) * 10) / 10;
  if (delta === 0) return [];
  const abs = Math.abs(delta);
  if (delta < 0) {
    return [
      `⬆️ Седло: поднять на +${abs} мм (сохраняем угол разгибания колена в нижней точке).`,
      `🦵 Таз и колени: на +${abs * 2} мм больше зазора в верхней точке — легче дышать в низкой посадке и меньше нагрузка на колени/поясницу.`,
      `🎛 Кокпит: из-за подъёма седла перепад к рулю вырос на +${abs} мм — при желании компенсируйте кольцом под вынос (+5–10 мм).`,
    ];
  }
  return [
    `⬇️ Седло: опустить на −${abs} мм (сохраняем угол разгибания колена в нижней точке).`,
    `🦵 Таз и колени: на −${abs * 2} мм меньше зазора в верхней точке — следите за сгибанием колена в верхней точке.`,
    `🎛 Кокпит: из-за опускания седла перепад к рулю стал меньше на −${abs} мм — при желании компенсируйте кольцами вниз или выносом (−5–10 мм).`,
  ];
}

/** Computes the saddle / drop / reach compensation of a crank override. */
export function computeCrankFitAdjustments(input: {
  recommendedCrankMm: number;
  selectedCrankMm?: number;
  saddleHeightMm: number;
}): CrankFitAdjustments {
  const { recommendedCrankMm, saddleHeightMm } = input;
  const selectedCrankMm = clampCrankMm(input.selectedCrankMm ?? recommendedCrankMm);
  const deltaMm = Math.round((selectedCrankMm - recommendedCrankMm) * 10) / 10;
  // `-0` would leak into equality checks: normalise every signed delta.
  const signed = (value: number): number => (value === 0 ? 0 : value);
  const compensation = signed(-deltaMm);
  return {
    recommendedCrankMm,
    selectedCrankMm,
    deltaMm,
    isModified: deltaMm !== 0,
    saddleHeightMm: Math.round(saddleHeightMm - deltaMm),
    saddleDeltaMm: compensation,
    dropDeltaMm: compensation,
    effectiveReachDeltaMm: signed(Math.round(compensation * CRANK_REACH_FACTOR)),
    tips: buildCrankTips(recommendedCrankMm, selectedCrankMm),
  };
}
