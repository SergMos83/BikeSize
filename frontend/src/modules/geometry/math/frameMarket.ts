/** Market-split helpers shared by the catalog / comparison UI. */

/** Neutral badge copy for archive / secondary-market frames. */
export const ARCHIVE_BADGE_LABEL = 'Архив / Вторичка';

/** Short form of the same badge (narrow dropdown hints / chips). */
export const ARCHIVE_SHORT_LABEL = 'Архив';

/** English equivalent of the badge (kept for future locale switching). */
export const ARCHIVE_BADGE_LABEL_EN = 'Archive / Used';

/** Minimal frame shape needed to build a display title. */
export interface FrameTitleSource {
  brand: string;
  model: string;
  modelYear?: number | null;
}

/** Minimal frame shape needed to detect the market split. */
export interface FrameMarketSource {
  isCurrentMarket?: boolean;
}

/**
 * `Merida Big.Nine 500 (2018)` — the model year is appended when known.
 * Unnamed years are omitted instead of rendering a bare `()`.
 */
export function formatFrameTitle(frame: FrameTitleSource): string {
  const name = `${frame.brand} ${frame.model}`.trim();
  return frame.modelYear ? `${name} (${frame.modelYear})` : name;
}

/** `true` only for explicitly archived frames (missing flag counts as current). */
export function isArchiveFrame(frame: FrameMarketSource): boolean {
  return frame.isCurrentMarket === false;
}
