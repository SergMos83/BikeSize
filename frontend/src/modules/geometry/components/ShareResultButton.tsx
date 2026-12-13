import { useCallback, useEffect, useRef, useState } from 'react';
import type { MatchedBike, RiderProfile } from '../types/geometry.types';
import type { FitResult } from '../math/calculator';
import { useTelegram } from '../../../shared/telegram/useTelegram';
import { COPY_CONFIRMATION_MS, copyChatResult } from '../services/copyChatResult';
import { DISCIPLINE_LABEL, buildChatShareText } from '../services/chatShareText';

/** Kept exported for the legacy `DISCIPLINE_LABEL` imports. */
export { DISCIPLINE_LABEL };

/** Props: everything needed to build the chat-friendly fit summary. */
export interface ShareResultButtonProps {
  profile: RiderProfile;
  result: FitResult;
  topMatch?: MatchedBike;
}

type ShareState = 'idle' | 'copied' | 'error';

/** Button labels of the copy action. */
export const SHARE_BUTTON_LABEL = '📋 Скопировать расчёт для чата';
export const SHARE_COPIED_LABEL = '✅ Скопировано! Вставьте в чат';

/**
 * «📋 Скопировать расчёт для чата» — the viral chat-copy action under the top-3
 * matches.
 *
 * Copies the `@BikeTPCbot` template (no `https://` links, so Telegram anti-spam
 * bots keep it), fires the `success` haptic and the anonymized `share_copied`
 * goal (`discipline` only), then shows «✅ Скопировано! Вставьте в чат» for
 * `COPY_CONFIRMATION_MS`. The copied text itself never reaches analytics.
 */
export function ShareResultButton({ profile, result, topMatch }: ShareResultButtonProps) {
  const [state, setState] = useState<ShareState>('idle');
  const { hapticNotification } = useTelegram();
  const resetTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (resetTimer.current !== null) window.clearTimeout(resetTimer.current);
    },
    [],
  );

  const handleClick = useCallback(async () => {
    const ok = await copyChatResult({
      text: buildChatShareText(profile, result, topMatch),
      discipline: profile.discipline,
      haptic: hapticNotification,
    });
    setState(ok ? 'copied' : 'error');
    if (!ok) return;
    if (resetTimer.current !== null) window.clearTimeout(resetTimer.current);
    resetTimer.current = window.setTimeout(() => {
      resetTimer.current = null;
      setState('idle');
    }, COPY_CONFIRMATION_MS);
  }, [hapticNotification, profile, result, topMatch]);

  return (
    <div className="space-y-1">
      <button
        type="button"
        onClick={() => void handleClick()}
        aria-live="polite"
        className="w-full rounded-xl bg-soft px-2 py-2.5 text-[11px] font-semibold leading-tight text-ink ring-1 ring-line transition active:opacity-80"
      >
        {state === 'copied' ? SHARE_COPIED_LABEL : SHARE_BUTTON_LABEL}
      </button>
      {state === 'error' ? (
        <p className="rounded-lg border-l-2 border-rose-500 bg-soft px-2.5 py-1.5 text-[10px] leading-snug text-ink">
          Не удалось скопировать — выделите текст вручную
        </p>
      ) : null}
    </div>
  );
}

export default ShareResultButton;
