/**
 * Ordered catalogue of every geometry field shown in the directory tab.
 *
 * `buildGeometryRows` hides a field only when **every** frame in the current
 * view has `null` there, so a single-frame sheet never prints empty rows and a
 * two-frame comparison only shows the geometry both bikes really report.
 */
import type { CatalogFrame } from '../types/geometry.types';
import { deriveFrontCenterMm } from './contourMath';

export type GeometryUnit = 'мм' | '°';

export type GeometryFieldKey =
  | 'stackMm'
  | 'reachMm'
  | 'ettMm'
  | 'htaDeg'
  | 'staDeg'
  | 'headTubeLengthMm'
  | 'seatTubeLengthMm'
  | 'chainstayMm'
  | 'wheelbaseMm'
  | 'frontCenterMm'
  | 'bbDropMm'
  | 'forkRakeMm'
  | 'standoverMm'
  | 'trailMm';

export interface GeometryField {
  key: GeometryFieldKey;
  label: string;
  unit: GeometryUnit;
  /** Angles keep one decimal, millimetres stay integers. */
  decimals: number;
}

/** Display order of the geometry comparison table. */
export const GEOMETRY_FIELDS: readonly GeometryField[] = [
  { key: 'stackMm', label: 'Стэк (Stack)', unit: 'мм', decimals: 0 },
  { key: 'reachMm', label: 'Рич (Reach)', unit: 'мм', decimals: 0 },
  { key: 'ettMm', label: 'ЕТТ (верхняя труба)', unit: 'мм', decimals: 0 },
  { key: 'htaDeg', label: 'Угол рулевой (HTA)', unit: '°', decimals: 1 },
  { key: 'staDeg', label: 'Угол подседельной (STA)', unit: '°', decimals: 1 },
  { key: 'headTubeLengthMm', label: 'Длина рулевого стакана', unit: 'мм', decimals: 0 },
  { key: 'seatTubeLengthMm', label: 'Длина подседельной трубы', unit: 'мм', decimals: 0 },
  { key: 'chainstayMm', label: 'Длина перьев (Chainstay)', unit: 'мм', decimals: 0 },
  { key: 'wheelbaseMm', label: 'Колёсная база (Wheelbase)', unit: 'мм', decimals: 0 },
  { key: 'frontCenterMm', label: 'Передний центр (Front Center)', unit: 'мм', decimals: 0 },
  { key: 'bbDropMm', label: 'Провис каретки (BB Drop)', unit: 'мм', decimals: 0 },
  { key: 'forkRakeMm', label: 'Вылет вилки (Fork Rake)', unit: 'мм', decimals: 0 },
  { key: 'standoverMm', label: 'Стендовер (Standover)', unit: 'мм', decimals: 0 },
  { key: 'trailMm', label: 'Трейл (Trail)', unit: 'мм', decimals: 0 },
];

/** Numeric value of one field, or `null` when the API omitted it. */
export function geometryValue(frame: CatalogFrame, key: GeometryFieldKey): number | null {
  const value = frame[key];
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  // Brands that publish the wheelbase and chainstay but not `front_center_mm`
  // still get the front-centre row from the shared derivation.
  if (key === 'frontCenterMm') {
    return deriveFrontCenterMm(frame.wheelbaseMm, frame.chainstayMm, frame.bbDropMm);
  }
  return null;
}

/** One table row: the field plus one value per visible frame. */
export interface GeometryRow {
  field: GeometryField;
  values: (number | null)[];
}

/** Builds only the rows that at least one frame actually reports. */
export function buildGeometryRows(
  frames: CatalogFrame[],
  fields: readonly GeometryField[] = GEOMETRY_FIELDS,
): GeometryRow[] {
  return fields
    .map((field) => ({
      field,
      values: frames.map((frame) => geometryValue(frame, field.key)),
    }))
    .filter((row) => row.values.some((value) => value !== null));
}

function formatNumber(value: number, decimals: number): string {
  const factor = 10 ** decimals;
  const rounded = Math.round(value * factor) / factor;
  if (decimals === 0) return String(rounded);
  return rounded.toFixed(decimals).replace(/\.0$/, '');
}

/** Millimetres keep a space, degrees stick to the number (`73.5°`). */
function withUnit(text: string, unit: GeometryUnit): string {
  return unit === '°' ? `${text}°` : `${text} ${unit}`;
}

/** `560 мм`, `73.5°`; missing values render as an em dash. */
export function formatGeometryValue(value: number | null, field: GeometryField): string {
  if (value === null) return '—';
  return withUnit(formatNumber(value, field.decimals), field.unit);
}

/** `+12 мм`, `-0.5°` (a zero delta has no sign). */
export function formatGeometryDelta(value: number | null, field: GeometryField): string {
  if (value === null) return '—';
  const sign = value > 0 ? '+' : value < 0 ? '-' : '';
  return withUnit(`${sign}${formatNumber(Math.abs(value), field.decimals)}`, field.unit);
}
