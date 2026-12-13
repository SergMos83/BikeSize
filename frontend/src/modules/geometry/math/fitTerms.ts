/**
 * Russian cycling terminology enforced by UI v2.
 *
 * The product copy never shows the English jargon: `Stack` is `СТЭК`,
 * `Reach` is `РИЧ`, `Toe Overlap` is «нога цепляет колесо (оверлап)»,
 * `Ape Index` is «индекс рук» and `ETT` always comes with its plain-language
 * decoding. Using constants keeps every card consistent.
 */
import type { Discipline, Flexibility, Posture } from '../types/geometry.types';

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

/** Popover title of the stack metric (`ⓘ` tooltip). */
export const STACK_INFO_TITLE = 'Стэк (Stack)';
/** Popover title of the reach metric (`ⓘ` tooltip). */
export const REACH_INFO_TITLE = 'Рич (Reach)';
/** Plain-Russian explanation behind the `СТЭК` `ⓘ` icon. */
export const STACK_EXPLANATION =
  'Вертикальное расстояние от центра каретки до верха рулевого стакана. Определяет высоту руля и то, насколько прямой или спортивной будет посадка.';
/** Plain-Russian explanation behind the `РИЧ` `ⓘ` icon. */
export const REACH_EXPLANATION =
  'Горизонтальное расстояние от центра каретки до верха рулевого стакана. Определяет длину переднего треугольника и то, насколько далеко придётся тянуться к рулю.';

/** Discipline pills, in display order. */
export const DISCIPLINE_OPTIONS: readonly { id: Discipline; label: string }[] = [
  { id: 'road', label: 'Шоссе' },
  { id: 'gravel', label: 'Грэвел' },
  { id: 'mtb', label: 'МТБ' },
  { id: 'city', label: 'Город' },
];

/** Lower-case discipline name for sentences. */
export const DISCIPLINE_SENTENCE: Record<Discipline, string> = {
  road: 'шоссе',
  gravel: 'грэвел',
  mtb: 'МТБ',
  city: 'город',
};

/** Riding posture presets — always visible, independent of Pro flexibility. */
export const POSTURE_OPTIONS: readonly { id: Posture; label: string }[] = [
  { id: 'sport', label: 'Спорт' },
  { id: 'balance', label: 'Баланс' },
  { id: 'comfort', label: 'Комфорт' },
];

/** `⚡ Профи` preset, appended only while `Pro-режим` is on. */
export const PRO_PELOTON_OPTION: { id: Posture; label: string } = {
  id: 'pro_peloton',
  label: '⚡ Профи',
};

/** Caption of the active `⚡ Профи` preset. */
export const PRO_PELOTON_HINT =
  'Посадка про-пелотона (WorldTour): минимальный рулевой стакан на 1–2 размера ниже + вынос 115–135 мм.';

/**
 * One-line caption under the posture control: how the preset shifts the target
 * `СТЭК` / `РИЧ` numbers.
 */
export const POSTURE_HINTS: Record<Posture, string> = {
  sport:
    'Спортивная посадка (даунсайзинг): низкий рулевой стакан, длину кокпита добираем более длинным выносом.',
  balance: 'Баланс: эталонное соотношение высоты и длины для вашей дисциплины',
  comfort: 'Комфорт: руль выше (больше Стэк), посадка короче (меньше Рич)',
  pro_peloton: PRO_PELOTON_HINT,
};

/**
 * Traffic-light colours of the posture control: `Спорт` rose, `Баланс` amber,
 * `Комфорт` emerald, `⚡ Профи` violet (a distinct WorldTour accent).
 */
export const POSTURE_TONES: Record<Posture, string> = {
  sport: 'bg-[#EF4444] text-white shadow-sm',
  balance: 'bg-[#F59E0B] text-white shadow-sm',
  comfort: 'bg-[#10B981] text-white shadow-sm',
  pro_peloton: 'bg-[#8B5CF6] text-white shadow-sm',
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
