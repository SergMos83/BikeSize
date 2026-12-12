/**
 * Share / export flow of the branded comparison PNG.
 *
 * Native-first: `navigator.share({ files })` when the WebView supports file
 * sharing, otherwise the card is downloaded as `bikesize-compare.png` and a
 * concise text summary is copied to the clipboard. Every dependency is
 * injectable, so the flow is unit-testable in the node Vitest environment.
 */
import type { CatalogFrame } from '../types/geometry.types';
import type { FrameAlignment } from '../svg/frameAlignment';
import { formatFrameTitle } from '../math/frameMarket';
import { trackEvent } from '../../../shared/analytics/trackEvent';
import { ALIGNMENT_LABEL, PNG_FILE_NAME } from './comparisonCardTheme';
import { renderComparisonPng, type ComparisonPngOptions } from './renderComparisonPng';

export type ShareOutcome = 'shared' | 'downloaded' | 'error';

export const SHARE_TITLE = 'BikeSize · Сравнение геометрии';

export interface ShareComparisonDeps {
  renderPng?: (options: ComparisonPngOptions) => Promise<Blob>;
  makeFile?: (blob: Blob) => File;
  share?: ((data: ShareData) => Promise<void>) | null;
  canShare?: ((data: ShareData) => boolean) | null;
  download?: ((blob: Blob, name: string) => void) | null;
  copyText?: ((text: string) => Promise<void>) | null;
  track?: () => void;
}

/** Concise plain-text summary shared alongside the PNG / copied on desktop. */
export function comparisonShareText(
  frameA: CatalogFrame,
  frameB: CatalogFrame | null,
  alignment: FrameAlignment,
): string {
  const line = (frame: CatalogFrame): string =>
    `${formatFrameTitle(frame)} · ${frame.sizeLabel} — Stack ${frame.stackMm}, Reach ${frame.reachMm}, ETT ${frame.ettMm} мм`;
  const rows = [line(frameA)];
  if (frameB) rows.push(line(frameB));
  return [SHARE_TITLE, ...rows, `Выравнивание: ${ALIGNMENT_LABEL[alignment].toLowerCase()}`].join('\n');
}

function downloadBlob(blob: Blob, name: string): void {
  if (typeof document === 'undefined' || typeof URL.createObjectURL !== 'function') return;
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

async function copyToClipboard(text: string): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
  }
}

function browserShare(): ((data: ShareData) => Promise<void>) | null {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function'
    ? navigator.share.bind(navigator)
    : null;
}

function browserCanShare(): ((data: ShareData) => boolean) | null {
  return typeof navigator !== 'undefined' && typeof navigator.canShare === 'function'
    ? navigator.canShare.bind(navigator)
    : null;
}

/**
 * Renders the card and either shares it or falls back to download + clipboard.
 * The click itself is always counted as `share_copied` (the funnel event).
 */
export async function shareComparison(
  options: ComparisonPngOptions,
  deps: ShareComparisonDeps = {},
): Promise<ShareOutcome> {
  (deps.track ?? (() => trackEvent('share_copied')))();

  const text = comparisonShareText(options.frameA, options.frameB, options.alignment);
  try {
    const renderPng = deps.renderPng ?? renderComparisonPng;
    const blob = await renderPng(options);
    const share = deps.share !== undefined ? deps.share : browserShare();
    const canShare = deps.canShare !== undefined ? deps.canShare : browserCanShare();

    if (share) {
      const makeFile =
        deps.makeFile ?? ((data: Blob) => new File([data], PNG_FILE_NAME, { type: 'image/png' }));
      const payload: ShareData = { files: [makeFile(blob)], title: SHARE_TITLE, text };
      if (!canShare || canShare(payload)) {
        await share(payload);
        return 'shared';
      }
    }

    const download = deps.download !== undefined ? deps.download : downloadBlob;
    download?.(blob, PNG_FILE_NAME);
    const copy = deps.copyText !== undefined ? deps.copyText : copyToClipboard;
    await copy?.(text);
    return 'downloaded';
  } catch {
    return 'error';
  }
}
