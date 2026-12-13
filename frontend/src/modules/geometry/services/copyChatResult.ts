/**
 * Clipboard action of the Tab 1 «📋 Скопировать расчёт для чата» button.
 *
 * `navigator.clipboard.writeText` is the primary path; older Telegram WebViews
 * (no Clipboard API or a denied permission) fall back to a hidden `<textarea>`
 * plus `document.execCommand('copy')`. Every side effect is injectable, so the
 * flow is unit-testable in a DOM environment.
 */
import { trackEvent } from '../../../shared/analytics/trackEvent';
import type { Discipline } from '../types/geometry.types';

/** How long the «✅ Скопировано! Вставьте в чат» confirmation stays visible. */
export const COPY_CONFIRMATION_MS = 2000;

export type CopyTextFn = (text: string) => Promise<boolean>;

/** Legacy WebView path: a hidden textarea + `execCommand('copy')`. */
function copyWithTextarea(text: string): boolean {
  if (typeof document === 'undefined' || typeof document.execCommand !== 'function') return false;
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '0';
    area.style.left = '0';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    area.setSelectionRange?.(0, text.length);
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

/** Copies `text` through the Clipboard API, then the textarea fallback. */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      /* permission denied — the legacy path below still works */
    }
  }
  return copyWithTextarea(text);
}

export interface CopyChatResultOptions {
  /** Already formatted message (`buildChatShareText`). */
  text: string;
  discipline: Discipline;
  copyText?: CopyTextFn;
  /** Haptic notification, `Telegram.WebApp.HapticFeedback.notificationOccurred`. */
  haptic?: (type: 'success') => void;
  track?: (name: 'share_copied', params: { discipline: Discipline }) => void;
}

/**
 * Copies the message, then fires the success haptic + the `share_copied` funnel
 * event. Returns `false` when both clipboard paths failed (the button shows the
 * manual-copy hint instead).
 */
export async function copyChatResult(options: CopyChatResultOptions): Promise<boolean> {
  const copy = options.copyText ?? copyTextToClipboard;
  const ok = await copy(options.text);
  if (!ok) return false;
  options.haptic?.('success');
  (options.track ?? trackEvent)('share_copied', { discipline: options.discipline });
  return true;
}
