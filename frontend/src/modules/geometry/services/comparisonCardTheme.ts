/**
 * Visual constants and copy of the branded comparison PNG card.
 *
 * Kept separate from the Canvas drawing routine so the 800 × 620 layout, both
 * Telegram palettes and the legend strings can be reused (and asserted) without
 * mounting a real canvas.
 */
import type { CatalogFrame } from '../types/geometry.types';
import type { FrameAlignment } from '../svg/frameAlignment';

export type ComparisonTheme = 'light' | 'dark';

export const PNG_WIDTH = 800;
export const PNG_HEIGHT = 620;
export const PNG_FILE_NAME = 'bikesize-compare.png';

/** Slot accents shared with the SVG overlay and the comparison table. */
export const BLUE = '#2E8BE6';
export const ORANGE = '#F97316';

export const CARD_TITLE = 'BikeSize • Сравнение геометрии';
export const CARD_WATERMARK = 'Сравнено в Telegram Mini App • @BikeSizeBot';

export const ALIGNMENT_LABEL: Record<FrameAlignment, string> = {
  ground: 'По земле',
  bb: 'По каретке',
};

export interface CardPalette {
  bg: string;
  card: string;
  stage: string;
  ink: string;
  muted: string;
  line: string;
}

/** Same tokens as the app themes (`index.css`), flattened for Canvas 2D. */
export const CARD_PALETTE: Record<ComparisonTheme, CardPalette> = {
  dark: {
    bg: '#0B0C0E',
    card: '#15171B',
    stage: '#1B1F26',
    ink: '#F5F7FA',
    muted: '#9AA4B2',
    line: '#2A2F38',
  },
  light: {
    bg: '#EEF2F7',
    card: '#FFFFFF',
    stage: '#F4F7FB',
    ink: '#111418',
    muted: '#5B6472',
    line: '#D6DCE5',
  },
};

export const CARD_FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

/** `700 24px …` font shorthand for `ctx.font`. */
export const cardFont = (weight: number, size: number): string =>
  `${weight} ${size}px ${CARD_FONT}`;

/** `Stack 560 · Reach 390 · ETT 545 · BB Drop 70 · Wheelbase 995 мм`. */
export function metricsLine(frame: CatalogFrame): string {
  const mm = (value: number | null | undefined): string =>
    typeof value === 'number' && Number.isFinite(value) ? String(Math.round(value)) : '—';
  return [
    `Stack ${mm(frame.stackMm)}`,
    `Reach ${mm(frame.reachMm)}`,
    `ETT ${mm(frame.ettMm)}`,
    `BB Drop ${mm(frame.bbDropMm)}`,
    `Wheelbase ${mm(frame.wheelbaseMm)}`,
  ].join(' · ');
}
