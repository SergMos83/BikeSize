/**
 * Interactive geometry reference diagram — marker metadata.
 * One snake_case key per callout plus the mapping to the camelCase catalogue
 * fields used by `GeometryComparisonTable`, so a row tap highlights a callout.
 */
import type { CatalogFrame } from '../types/geometry.types';
import type { GeometryFieldKey } from '../services/geometryFields';

export type GuideKey =
  | 'stack_mm'
  | 'reach_mm'
  | 'ett_mm'
  | 'head_tube_angle'
  | 'seat_tube_angle'
  | 'head_tube_mm'
  | 'seat_tube_mm'
  | 'chainstay_mm'
  | 'wheelbase_mm'
  | 'bb_drop_mm'
  | 'fork_rake_mm'
  | 'trail_mm';

type GuideUnit = 'мм' | '°';

const GUIDE_META: readonly [GuideKey, string, GuideUnit][] = [
  ['stack_mm', 'Стэк', 'мм'],
  ['reach_mm', 'Рич', 'мм'],
  ['ett_mm', 'ЕТТ', 'мм'],
  ['head_tube_angle', 'Угол рулевой', '°'],
  ['seat_tube_angle', 'Угол подсед.', '°'],
  ['head_tube_mm', 'Стакан', 'мм'],
  ['seat_tube_mm', 'Подсед. труба', 'мм'],
  ['chainstay_mm', 'Перья', 'мм'],
  ['wheelbase_mm', 'База', 'мм'],
  ['bb_drop_mm', 'Провис', 'мм'],
  ['fork_rake_mm', 'Вылет вилки', 'мм'],
  ['trail_mm', 'Трейл', 'мм'],
];

/** Display order of the tappable parameter chips. */
export const GUIDE_KEYS: readonly GuideKey[] = GUIDE_META.map(([key]) => key);

export const GUIDE_LABELS = Object.fromEntries(
  GUIDE_META.map(([key, label]) => [key, label]),
) as Record<GuideKey, string>;

const GUIDE_UNITS = Object.fromEntries(
  GUIDE_META.map(([key, , unit]) => [key, unit]),
) as Record<GuideKey, GuideUnit>;

const GUIDE_FIELDS: readonly [GuideKey, GeometryFieldKey][] = [
  ['stack_mm', 'stackMm'],
  ['reach_mm', 'reachMm'],
  ['ett_mm', 'ettMm'],
  ['head_tube_angle', 'htaDeg'],
  ['seat_tube_angle', 'staDeg'],
  ['head_tube_mm', 'headTubeLengthMm'],
  ['seat_tube_mm', 'seatTubeLengthMm'],
  ['chainstay_mm', 'chainstayMm'],
  ['wheelbase_mm', 'wheelbaseMm'],
  ['bb_drop_mm', 'bbDropMm'],
  ['fork_rake_mm', 'forkRakeMm'],
  ['trail_mm', 'trailMm'],
];

const GUIDE_TO_FIELD = Object.fromEntries(GUIDE_FIELDS) as Record<GuideKey, GeometryFieldKey>;
const FIELD_TO_GUIDE = Object.fromEntries(
  GUIDE_FIELDS.map(([guide, field]) => [field, guide]),
) as Record<string, GuideKey>;

const isGuideKey = (value: string): value is GuideKey => value in GUIDE_TO_FIELD;

/** `stackMm` → `stack_mm`; unknown table fields return `null`. */
export function guideKeyOfField(field: string | null | undefined): GuideKey | null {
  if (!field) return null;
  return FIELD_TO_GUIDE[field] ?? null;
}

/** `stack_mm` → `stackMm`; unknown callout keys return `null`. */
export function guideFieldOfKey(key: string | null | undefined): GeometryFieldKey | null {
  if (!key || !isGuideKey(key)) return null;
  return GUIDE_TO_FIELD[key];
}

/** Accepts either the callout key or the table field key. */
export function normalizeGuideKey(value: string | null | undefined): GuideKey | null {
  if (!value) return null;
  return isGuideKey(value) ? value : guideKeyOfField(value);
}

/** Second tap on the active chip clears the highlight. */
export function toggleGuideKey(active: GuideKey | null, next: GuideKey): GuideKey | null {
  return active === next ? null : next;
}

/** Value published in the catalogue (`null` when the API omitted it). */
export function guideValue(frame: CatalogFrame, key: GuideKey): number | null {
  const value = frame[GUIDE_TO_FIELD[key]];
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** `560 мм` / `73.5°`, an em dash when the value is unknown. */
export function formatGuideValue(key: GuideKey, value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  const unit = GUIDE_UNITS[key];
  if (unit === '°') return `${Math.round(value * 10) / 10}°`;
  return `${Math.round(value)} ${unit}`;
}
