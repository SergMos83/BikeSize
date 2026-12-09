import { useState } from 'react';
import { useTelegram } from '../../../shared/telegram/useTelegram';
import { openStarsDonation } from '../services/stars';
import { PRESET_STAR_AMOUNTS, type StarsDonationOutcome } from '../types/payments.types';

/**
 * Telegram Stars support block.
 *
 * Three preset tiers (25 / 50 / 150 ⭐) call the backend for an invoice link and
 * hand it to `Telegram.WebApp.openInvoice`. Every outcome — paid, cancelled,
 * closed sheet, desktop browser, unsupported client or a network failure — turns
 * into one calm inline banner, never into an `alert()` or a rejected promise.
 */

/** One Russian line per outcome; only `paid` is a success. */
const OUTCOME_TEXT: Record<StarsDonationOutcome, string> = {
  paid: 'Спасибо за поддержку проекта! ⭐️',
  cancelled: 'Оплата отменена — ничего страшного, спасибо, что заглянули',
  pending: 'Платёж открыт в Telegram — завершите его там, окно вернётся в бота',
  failed: 'Оплата не прошла. Попробуйте ещё раз чуть позже',
  error: 'Не удалось создать счёт. Проверьте связь и попробуйте позже',
  not_configured: 'Донаты ещё не подключены — загляните позже',
  outside_telegram: 'Звёзды отправляются только из Telegram: откройте мини-приложение через бота',
  unsupported_client: 'Ваш клиент Telegram не умеет оплачивать звёздами — обновите приложение',
};

/** Banner styling per outcome: the paid line is the only green one. */
function bannerClass(outcome: StarsDonationOutcome): string {
  if (outcome === 'paid') {
    return 'bg-emerald-50 text-emerald-800 ring-emerald-200';
  }
  if (outcome === 'failed' || outcome === 'error') {
    return 'bg-rose-50 text-rose-700 ring-rose-200';
  }
  return 'bg-slate-50 text-slate-600 ring-slate-200';
}

export function StarsDonationCard() {
  const { hapticNotification } = useTelegram();
  const [pendingAmount, setPendingAmount] = useState<number | null>(null);
  const [outcome, setOutcome] = useState<StarsDonationOutcome | null>(null);

  const isBusy = pendingAmount !== null;

  const donate = (amountStars: number) => {
    if (isBusy) return;
    setPendingAmount(amountStars);
    setOutcome(null);

    void openStarsDonation(amountStars)
      .then((result) => {
        setPendingAmount(null);
        setOutcome(result);
        if (result === 'paid') hapticNotification('success');
        else if (result === 'failed' || result === 'error') hapticNotification('error');
      })
      .catch(() => {
        // `openStarsDonation` never rejects; the UI stays safe if it ever does.
        setPendingAmount(null);
        setOutcome('error');
      });
  };

  return (
    <section className="space-y-2 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
      <div className="space-y-1">
        <p className="text-sm font-semibold text-slate-900">Поддержать проект звёздами</p>
        <p className="text-xs text-slate-500">
          Подбор рамы бесплатный. Звёзды идут автору на новые обзоры и тесты геометрии
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {PRESET_STAR_AMOUNTS.map((amountStars) => (
          <button
            key={amountStars}
            type="button"
            aria-busy={pendingAmount === amountStars}
            disabled={isBusy}
            onClick={() => donate(amountStars)}
            className="rounded-xl border border-slate-300 bg-white px-2 py-2.5 text-sm font-semibold tabular-nums text-slate-900 transition active:bg-slate-50 disabled:opacity-50"
          >
            {pendingAmount === amountStars ? '…' : `${amountStars} ⭐️`}
          </button>
        ))}
      </div>

      {outcome !== null ? (
        <p
          aria-live="polite"
          role="status"
          className={`rounded-lg px-2.5 py-1.5 text-xs leading-snug ring-1 ${bannerClass(outcome)}`}
        >
          {OUTCOME_TEXT[outcome]}
        </p>
      ) : null}
    </section>
  );
}

export default StarsDonationCard;
