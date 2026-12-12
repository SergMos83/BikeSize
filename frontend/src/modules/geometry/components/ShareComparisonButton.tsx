import { useState } from 'react';
import type { CatalogFrame } from '../types/geometry.types';
import type { FrameAlignment } from '../svg/frameAlignment';
import { shareComparison } from '../services/shareComparison';

export type ShareButtonState = 'idle' | 'busy' | 'done' | 'error';

export interface ShareComparisonButtonProps {
  /** Blue slot frame; the first selected bike of the compare tab. */
  frameA: CatalogFrame | null;
  /** Orange slot frame (optional — one selected bike is enough to share). */
  frameB: CatalogFrame | null;
  alignment: FrameAlignment;
  /** Overrides the Telegram palette lookup (defaults to the `<html>` class). */
  theme?: 'light' | 'dark';
}

function currentTheme(): 'light' | 'dark' {
  if (
    typeof document !== 'undefined' &&
    document.documentElement.className.includes('theme-light')
  ) {
    return 'light';
  }
  return 'dark';
}

/**
 * «📤 Поделиться сравнением» at the bottom of the compare tab.
 *
 * Renders the branded PNG through `shareComparison`: native file sharing when
 * the WebView supports it, otherwise the PNG is downloaded and the summary is
 * copied to the clipboard. Hidden until at least one bike is selected.
 */
export function ShareComparisonButton({
  frameA,
  frameB,
  alignment,
  theme,
}: ShareComparisonButtonProps) {
  const [state, setState] = useState<ShareButtonState>('idle');
  const primary = frameA ?? frameB;
  if (!primary) return null;

  const onClick = async () => {
    if (state === 'busy') return;
    setState('busy');
    const outcome = await shareComparison({
      frameA: primary,
      frameB: frameA ? frameB : null,
      alignment,
      theme: theme ?? currentTheme(),
    });
    setState(outcome === 'error' ? 'error' : 'done');
  };

  return (
    <div className="space-y-1" data-share-comparison-wrap>
      <button
        type="button"
        data-share-comparison
        disabled={state === 'busy'}
        onClick={() => void onClick()}
        className="w-full rounded-xl bg-accent px-3 py-2.5 text-[12px] font-bold text-white shadow-sm disabled:opacity-60"
      >
        {state === 'busy' ? 'Готовим PNG…' : '📤 Поделиться сравнением'}
      </button>
      {state === 'done' ? (
        <p className="px-1 text-center text-[10px] leading-snug text-muted" data-share-status="done">
          PNG отправлен или сохранён, текст-сводка скопирован.
        </p>
      ) : null}
      {state === 'error' ? (
        <p className="px-1 text-center text-[10px] leading-snug text-rose-500" data-share-status="error">
          Не удалось подготовить PNG. Попробуйте ещё раз.
        </p>
      ) : null}
    </div>
  );
}

export default ShareComparisonButton;
