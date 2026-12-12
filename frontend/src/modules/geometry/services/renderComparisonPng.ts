/**
 * Branded comparison PNG renderer — native Canvas 2D only.
 *
 * `drawComparisonCard` is the pure drawing routine (asserted in tests with a
 * recording context); `renderComparisonPng` mounts an off-screen canvas and
 * encodes the `image/png` blob. No `html2canvas`, no external dependency.
 *
 * Layout: header + alignment badge, one legend pill per selected bike with the
 * key metrics, the vector-crisp tubular stage (`comparisonCardStage.ts`) and the
 * footer watermark.
 */
import type { CatalogFrame } from '../types/geometry.types';
import type { FrameAlignment } from '../svg/frameAlignment';
import { formatFrameTitle } from '../math/frameMarket';
import { drawStage, roundedRect, type LegendEntry } from './comparisonCardStage';
import {
  ALIGNMENT_LABEL,
  BLUE,
  CARD_PALETTE,
  CARD_TITLE,
  CARD_WATERMARK,
  ORANGE,
  PNG_HEIGHT,
  PNG_WIDTH,
  cardFont,
  metricsLine,
  type ComparisonTheme,
} from './comparisonCardTheme';

export interface ComparisonPngOptions {
  frameA: CatalogFrame;
  frameB: CatalogFrame | null;
  alignment: FrameAlignment;
  theme?: ComparisonTheme;
}

function drawLegend(
  ctx: CanvasRenderingContext2D,
  entries: LegendEntry[],
  palette: typeof CARD_PALETTE.dark,
): void {
  entries.forEach((entry, index) => {
    const y = 116 + index * 46;
    ctx.beginPath();
    ctx.arc(54, y, 7, 0, Math.PI * 2);
    ctx.fillStyle = entry.accent;
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.fillStyle = palette.ink;
    ctx.font = cardFont(700, 15);
    ctx.fillText(`${formatFrameTitle(entry.frame)} · ${entry.frame.sizeLabel}`, 70, y + 5);

    ctx.fillStyle = palette.muted;
    ctx.font = cardFont(500, 12);
    ctx.fillText(metricsLine(entry.frame), 70, y + 22);
  });
}

/** Draws the complete 800 × 620 branded card into any 2D context. */
export function drawComparisonCard(
  ctx: CanvasRenderingContext2D,
  options: ComparisonPngOptions,
): void {
  const palette = CARD_PALETTE[options.theme ?? 'dark'];
  const entries: LegendEntry[] = [{ frame: options.frameA, accent: BLUE }];
  if (options.frameB) entries.push({ frame: options.frameB, accent: ORANGE });

  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, PNG_WIDTH, PNG_HEIGHT);
  roundedRect(ctx, 20, 20, PNG_WIDTH - 40, PNG_HEIGHT - 40, 26);
  ctx.fillStyle = palette.card;
  ctx.fill();
  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Header + alignment badge.
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = palette.ink;
  ctx.font = cardFont(700, 24);
  ctx.fillText(CARD_TITLE, 44, 68);

  roundedRect(ctx, PNG_WIDTH - 196, 44, 152, 32, 16);
  ctx.fillStyle = BLUE;
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = cardFont(700, 14);
  ctx.textAlign = 'center';
  ctx.fillText(ALIGNMENT_LABEL[options.alignment], PNG_WIDTH - 120, 65);

  drawLegend(ctx, entries, palette);
  drawStage(ctx, entries, options.alignment, palette);

  // Footer watermark.
  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(44, 538);
  ctx.lineTo(PNG_WIDTH - 44, 538);
  ctx.stroke();
  ctx.fillStyle = palette.muted;
  ctx.font = cardFont(600, 13);
  ctx.textAlign = 'center';
  ctx.fillText(CARD_WATERMARK, PNG_WIDTH / 2, 572);
}

/** Renders the card into an off-screen canvas and resolves the PNG blob. */
export function renderComparisonPng(options: ComparisonPngOptions): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    if (typeof document === 'undefined') {
      reject(new Error('Canvas is unavailable'));
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = PNG_WIDTH;
    canvas.height = PNG_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      reject(new Error('Canvas 2D context is unavailable'));
      return;
    }
    drawComparisonCard(ctx, options);
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('PNG encoding failed'))),
      'image/png',
    );
  });
}
