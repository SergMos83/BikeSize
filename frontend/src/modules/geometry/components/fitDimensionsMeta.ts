/**
 * Interactive fit dimensions of the results blueprint.
 *
 * `stack_reach` is the clean default (classic `СТЭК` / `РИЧ` lines); the three
 * personal targets (`saddle`, `crank`, `stem`) each light up their own
 * measurement points on the bike drawing and explain themselves below the cards.
 */
export type ActiveFitDimension = 'stack_reach' | 'saddle' | 'crank' | 'stem';

/** Selectable card ids (everything except the default frame view). */
export type FitDimensionCardId = Exclude<ActiveFitDimension, 'stack_reach'>;

/** Beginner-friendly explanation shown under the three cards. */
export const DIMENSION_HINTS: Record<ActiveFitDimension, string> = {
  saddle:
    'Высота седла: измеряется от центра оси каретки вдоль подседельной трубы до верхней поверхности седла.',
  crank: 'Длина шатунов: расстояние от центра каретки до центра оси педали.',
  stem: 'Длина выноса: от центра рулевой трубы (штока) до центра руля. Помогает точно подогнать длину посадки.',
  stack_reach:
    'Нажмите на любой параметр выше (Седло, Шатуны или Вынос), чтобы увидеть точки замера на схеме.',
};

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
