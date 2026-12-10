/**
 * Russian cycling terminology enforced by UI v2.
 *
 * The product copy never shows the English jargon: `Stack` is `СТЭК`,
 * `Reach` is `РИЧ`, `Toe Overlap` is «нога цепляет колесо (оверлап)»,
 * `Ape Index` is «индекс рук» and `ETT` always comes with its plain-language
 * decoding. Using constants keeps every card consistent.
 */
import type { Discipline, Flexibility } from '../types/geometry.types';

/** Headline form of the frame stack (large numbers, badges). */
export const STACK_TERM = 'СТЭК';
/** Sentence form of the frame stack. */
export const STACK_TERM_SENTENCE = 'Стэк';
/** Headline form of the frame reach. */
export const REACH_TERM = 'РИЧ';
/** Sentence form of the frame reach. */
export const REACH_TERM_SENTENCE = 'Рич';
/** Full replacement of the `Toe Overlap` jargon. */
export const TOE_OVERLAP_TERM = 'Нога цепляет колесо (оверлап)';
/** Replacement of the `Ape Index` jargon. */
export const APE_INDEX_TERM = 'Индекс рук';
/** Replacement of the `Top Tube (ETT)` jargon. */
export const ETT_TERM = 'ЕТТ (верхняя труба)';

/** Discipline pills, in display order. */
export const DISCIPLINE_OPTIONS: readonly { id: Discipline; label: string }[] = [
  { id: 'road', label: 'Шоссе' },
  { id: 'gravel', label: 'Грэвел' },
  { id: 'mtb', label: 'МТБ' },
];

/** Lower-case discipline name for sentences. */
export const DISCIPLINE_SENTENCE: Record<Discipline, string> = {
  road: 'шоссе',
  gravel: 'грэвел',
  mtb: 'МТБ',
};

/** Riding posture control → the flexibility bucket consumed by the math core. */
export const POSTURE_OPTIONS: readonly { id: Flexibility; label: string }[] = [
  { id: 'high', label: 'Спорт' },
  { id: 'medium', label: 'Баланс' },
  { id: 'low', label: 'Комфорт' },
];

/**
 * Traffic-light colours of the posture control: `Спорт` rose, `Баланс` amber,
 * `Комфорт` emerald.
 */
export const POSTURE_TONES: Record<Flexibility, string> = {
  high: 'bg-[#EF4444] text-white shadow-sm',
  medium: 'bg-[#F59E0B] text-white shadow-sm',
  low: 'bg-[#10B981] text-white shadow-sm',
};

/** Pro-mode flexibility cards (mini-SVG icons live in `FitProControls`). */
export const FLEXIBILITY_OPTIONS: readonly { id: Flexibility; label: string; hint: string }[] = [
  { id: 'low', label: 'Не достаю', hint: 'до пола' },
  { id: 'medium', label: 'Пальцами', hint: 'до пола' },
  { id: 'high', label: 'Ладонями', hint: 'до пола' },
];

/** `+15 мм` / `−8 мм` / `0 мм`. */
export function signedMm(value: number): string {
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  return `${sign}${Math.abs(value)} мм`;
}

/** Arm span minus height: the plain-language «индекс рук». */
export function apeIndexCm(armSpanCm: number, heightCm: number): number {
  return Math.round(armSpanCm - heightCm);
}

/**
 * Rewrites the English jargon inside legacy verdict strings
 * (`Stack` → `СТЭК`, `Reach` → `РИЧ`) before they reach the screen.
 */
export function russifyGeometryText(text: string): string {
  return text
    .replace(/\bToe Overlap\b/g, TOE_OVERLAP_TERM)
    .replace(/\bApe Index\b/g, APE_INDEX_TERM)
    .replace(/\bReach\b/g, REACH_TERM)
    .replace(/\bStack\b/g, STACK_TERM);
}
