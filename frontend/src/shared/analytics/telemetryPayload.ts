/**
 * Anonymizing payload helpers of the funnel telemetry (`telemetry.ts`).
 *
 * Only `brand|model|size|discipline|mode|stars_amount` survive; everything else
 * (`tgWebAppData`, `telegram_id`, `username`, `initData`, free text) is dropped
 * before the value can reach Metrika or `POST /api/v1/events`.
 */
import type { MetrikaParams } from './metrika';

/** The only parameter keys allowed to reach Metrika / the backend. */
export const ALLOWED_PARAM_KEYS = [
  'brand',
  'model',
  'size',
  'discipline',
  'mode',
  'stars_amount',
] as const;

/** Truncation caps: 64 per Metrika value, 20 / 120 for the backend columns. */
export const MAX_VALUE_LENGTH = 64;
export const MAX_DISCIPLINE_LENGTH = 20;
export const MAX_META_LENGTH = 120;

/** Anything a caller may pass; unknown keys are dropped. */
export type RawGoalParams = Record<string, string | number | null | undefined>;

/** Keeps whitelisted, non-empty values only; `undefined` when nothing is left. */
export function sanitizeParams(params?: RawGoalParams): MetrikaParams | undefined {
  if (!params) return undefined;
  const clean: MetrikaParams = {};
  for (const key of ALLOWED_PARAM_KEYS) {
    const value = params[key];
    if (typeof value === 'number') {
      if (Number.isFinite(value)) clean[key] = value;
      continue;
    }
    if (typeof value !== 'string') continue;
    const trimmed = value.trim().slice(0, MAX_VALUE_LENGTH);
    if (trimmed) clean[key] = trimmed;
  }
  return Object.keys(clean).length > 0 ? clean : undefined;
}

/** `brand=Shulz;size=M` note (≤120 chars) for the `meta` column. */
export function buildMeta(params?: RawGoalParams): string | undefined {
  const clean = sanitizeParams(params) ?? {};
  const note = Object.entries(clean)
    .filter(([key]) => key !== 'discipline')
    .map(([key, value]) => `${key}=${value}`)
    .join(';');
  return note ? note.slice(0, MAX_META_LENGTH) : undefined;
}

/** Body of `POST /api/v1/events` (mirrors the pydantic schema field names). */
export interface TelemetryEventBody {
  event_name: string;
  discipline?: string;
  meta?: string;
}

/** Anonymized request body: whitelisted name, discipline and `meta` note. */
export function buildEventBody(
  name: string,
  params?: RawGoalParams,
): TelemetryEventBody {
  const body: TelemetryEventBody = { event_name: name };
  const clean = sanitizeParams(params);
  if (typeof clean?.discipline === 'string') {
    body.discipline = clean.discipline.slice(0, MAX_DISCIPLINE_LENGTH);
  }
  const meta = buildMeta(params);
  if (meta) body.meta = meta;
  return body;
}
