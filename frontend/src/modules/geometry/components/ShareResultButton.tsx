import { useState } from 'react';
import type { Discipline, MatchedBike, RiderProfile } from '../types/geometry.types';
import type { FitResult } from '../math/calculator';
import { trackEvent } from '../../../shared/analytics/trackEvent';
import { BOT_USERNAME } from '../../../shared/config/appConfig';

/** Props: everything needed to build the plain-text fit summary. */
export interface ShareResultButtonProps {
  profile: RiderProfile;
  result: FitResult;
  topMatch?: MatchedBike;
}

type ShareState = 'idle' | 'copied' | 'error';

export const DISCIPLINE_LABEL: Record<Discipline, string> = {
  road: 'шоссе',
  gravel: 'гревел',
  mtb: 'МТБ',
  city: 'город',
};

/** Human-readable summary: numbers only, no personal data. */
export function buildShareText(profile: RiderProfile, result: FitResult, topMatch?: MatchedBike): string {
  const inseam = profile.isInseamEstimated
    ? `${Math.round(profile.heightCm * 0.46)} см (оценка)`
    : `${profile.inseamCm} см`;
  const lines = [
    `Велогараж • подбор рамы (${DISCIPLINE_LABEL[profile.discipline]})`,
    `Рост ${Math.round(profile.heightCm)} см, инсим ${inseam}`,
    `Размер: ${result.recommendedSizeLabel}${result.secondarySizeLabel ? ` / ${result.secondarySizeLabel}` : ''}`,
    `СТЭК ${result.targetStackMm} мм • РИЧ ${result.targetReachMm} мм`,
    `Седло ${result.saddleHeightMm} мм • шатуны ${result.crankLengthMm} мм`,
  ];
  if (topMatch) {
    lines.push(`Из базы: ${topMatch.brand} ${topMatch.model} (${topMatch.sizeLabel}) — ${topMatch.fitScore}%`);
  }
  lines.push(`Подбор рамы: https://t.me/${BOT_USERNAME}`);
  return lines.join('\n');
}

/** Clipboard with a legacy `execCommand` fallback for old webviews. */
async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* permission denied — try the fallback below */
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

/**
 * "Скопировать результат" action.
 *
 * Copies the anonymized fit summary to the clipboard and reports the anonymized
 * `share_copied` goal (`size`, `discipline`) — the copied text itself never
 * reaches analytics.
 */
export function ShareResultButton({ profile, result, topMatch }: ShareResultButtonProps) {
  const [state, setState] = useState<ShareState>('idle');

  const handleClick = async () => {
    const ok = await copyText(buildShareText(profile, result, topMatch));
    setState(ok ? 'copied' : 'error');
    if (ok) trackEvent('share_copied', { size: result.recommendedSizeLabel, discipline: profile.discipline });
  };

  return (
    <div className="space-y-1">
      <button
        type="button"
        onClick={() => void handleClick()}
        className="w-full rounded-xl bg-soft px-2 py-2.5 text-[11px] font-semibold leading-tight text-ink ring-1 ring-line transition active:opacity-80"
      >
        {state === 'copied' ? '✅ Скопировано!' : '📤 Поделиться'}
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
