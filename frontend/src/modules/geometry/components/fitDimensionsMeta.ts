/**
 * Interactive fit dimensions of the results blueprint.
 *
 * `stack_reach` is the clean default (classic `СТЭК` / `РИЧ` lines); the three
 * personal targets (`saddle`, `crank`, `stem`) each light up their own
 * measurement points on the bike drawing and explain the formula behind them
 * (with the rider's real values) below the cards.
 */
import { signedMm } from '../math/fitTerms';

export type ActiveFitDimension = 'stack_reach' | 'saddle' | 'crank' | 'stem';

/** Selectable card ids (everything except the default frame view). */
export type FitDimensionCardId = Exclude<ActiveFitDimension, 'stack_reach'>;

/** Values the transparent formula explanations interpolate. */
export interface FitDimensionHintValues {
  saddleHeightMm: number;
  crankLengthMm: number;
  stemRangeMm: [number, number];
  /** Inseam the fit was computed with (measured, or the 0.46 × height estimate). */
  inseamCm: number;
  /** Saddle raise (+) or lower (−) caused by a crank-length override (mm). */
  crankSaddleDeltaMm?: number;
}

/** Default helper box copy: how to open the personal measurements. */
export const STACK_REACH_HINT =
  'Нажмите на любой параметр выше (Седло, Шатуны или Вынос), чтобы увидеть точки замера на схеме и формулу расчёта.';

/** `83.5` → `83.5`, `82` → `82`. */
const formatCm = (value: number): string => `${Math.round(value * 10) / 10}`;

/**
 * Transparent formula explanation of one dimension, filled with the rider's
 * values (`saddleHeight`, `crankLength`, `stemRange`, `inseam`).
 */
export function dimensionHint(
  id: ActiveFitDimension,
  values: FitDimensionHintValues,
): string {
  const { saddleHeightMm, crankLengthMm, stemRangeMm, inseamCm } = values;
  switch (id) {
    case 'saddle': {
      const base = `Высота седла (${saddleHeightMm} мм): рассчитывается по формуле ЛеМонда (инсим ${formatCm(inseamCm)} см × 0.883) от оси каретки до верха седла.`;
      const delta = values.crankSaddleDeltaMm ?? 0;
      return delta === 0 ? base : `${base} Поправка на выбранные шатуны: ${signedMm(delta)}.`;
    }
    case 'crank':
      return `Длина шатунов (${crankLengthMm} мм): подбирается по длине ноги (инсиму ${formatCm(inseamCm)} см) по современному стандарту байкфита для защиты тазобедренного сустава и поясницы.`;
    case 'stem':
      return `Длина выноса (${stemRangeMm[0]}–${stemRangeMm[1]} мм): диапазон для дисциплины и режима посадки, обеспечивающий нужную длину кокпита и управляемость.`;
    default:
      return STACK_REACH_HINT;
  }
}

/** The three tappable cards, in display order. */
export const FIT_DIMENSION_CARDS: ReadonlyArray<{ id: FitDimensionCardId; label: string }> = [
  { id: 'saddle', label: 'Седло, мм' },
  { id: 'crank', label: 'Шатуны, мм' },
  { id: 'stem', label: 'Вынос, мм' },
];

/**
 * Tapping the active card again returns to the clean default frame view.
 * Tapping an inactive card activates it.
 */
export function toggleDimension(
  current: ActiveFitDimension,
  next: FitDimensionCardId,
): ActiveFitDimension {
  return current === next ? 'stack_reach' : next;
}
