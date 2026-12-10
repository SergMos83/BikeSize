/**
 * Russian delta verdict for the two-frame comparison.
 *
 * The comparator returns millimetres; this module turns them into one clean
 * sentence per metric (no duplicated words, no English jargon) so the UI can
 * render two short lines instead of a wall of text.
 */
import { REACH_TERM_SENTENCE, STACK_TERM_SENTENCE } from './fitTerms';

/** Deltas under this threshold are treated as identical. */
export const COMPARE_DELTA_EPSILON_MM = 3;

export interface CompareVerdictLine {
  key: 'stack' | 'reach';
  label: string;
  deltaMm: number;
  text: string;
}

/** «Рич длиннее на 15 мм — посадка растянутее» / short / identical. */
function reachSentence(deltaMm: number): string {
  if (Math.abs(deltaMm) <= COMPARE_DELTA_EPSILON_MM) {
    return `${REACH_TERM_SENTENCE} одинаковый (±${COMPARE_DELTA_EPSILON_MM} мм) — посадка та же`;
  }
  return deltaMm > 0
    ? `${REACH_TERM_SENTENCE} длиннее на ${deltaMm} мм — посадка растянутее`
    : `${REACH_TERM_SENTENCE} короче на ${Math.abs(deltaMm)} мм — посадка компактнее`;
}

/** «Стэк выше на 20 мм — руль поднимется» / identical. */
function stackSentence(deltaMm: number): string {
  if (Math.abs(deltaMm) <= COMPARE_DELTA_EPSILON_MM) {
    return `${STACK_TERM_SENTENCE} одинаковый — высота руля не изменится`;
  }
  return deltaMm > 0
    ? `${STACK_TERM_SENTENCE} выше на ${deltaMm} мм — руль поднимется`
    : `${STACK_TERM_SENTENCE} ниже на ${Math.abs(deltaMm)} мм — компенсируйте кольцами под вынос`;
}

/** Two verdict lines: bike B relative to bike A, stack then reach. */
export function buildCompareVerdict(
  stackDeltaMm: number,
  reachDeltaMm: number,
): CompareVerdictLine[] {
  return [
    {
      key: 'stack',
      label: STACK_TERM_SENTENCE,
      deltaMm: stackDeltaMm,
      text: stackSentence(stackDeltaMm),
    },
    {
      key: 'reach',
      label: REACH_TERM_SENTENCE,
      deltaMm: reachDeltaMm,
      text: reachSentence(reachDeltaMm),
    },
  ];
}

/** One-line summary used by the live region above the overlay drawing. */
export function buildCompareHeadline(frameBName: string, stackDeltaMm: number, reachDeltaMm: number): string {
  const [stack, reach] = buildCompareVerdict(stackDeltaMm, reachDeltaMm);
  return `${reach.text}. ${stack.text}. Байк Б: ${frameBName}`;
}
