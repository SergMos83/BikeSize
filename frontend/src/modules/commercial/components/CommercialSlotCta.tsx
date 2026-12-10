import { useEffect, useMemo, useState } from 'react';
import { useTelegram } from '../../../shared/telegram/useTelegram';
import { trackEvent } from '../../../shared/analytics/trackEvent';
import {
  buildSlotGoUrl,
  buildSlotUrl,
  fetchCommercialSlot,
  postSlotClick,
  renderSlotText,
  type CommercialSlot,
  type SlotContext,
} from '../services/slot';

/** Props: the bike the slot should point at (top match or the calculated size). */
export interface CommercialSlotCtaProps {
  brand: string;
  model: string;
  size: string;
  discipline: string;
}

/**
 * Server-driven commercial slot (CPA / B2B pitch / sponsor).
 *
 * Hidden until `GET /api/v1/config/commercial-slot` answers `is_active: true`
 * with a usable template, so an empty config never shows a dead button. A click
 * sends the anonymized `cpa_button_click` goal, posts the CTR row to
 * `/api/v1/analytics/slot-click` and opens the server-templated advertiser URL
 * inside Telegram (`openLink`). The `erid` label (advertising marker) is rendered
 * right below the button when the config carries one.
 */
export function CommercialSlotCta({ brand, model, size, discipline }: CommercialSlotCtaProps) {
  const { openExternalUrl, openTelegramUrl } = useTelegram();
  const [slot, setSlot] = useState<CommercialSlot | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetchCommercialSlot(controller.signal).then((next) => {
      if (!controller.signal.aborted) setSlot(next);
    });
    return () => controller.abort();
  }, []);

  const ctx: SlotContext = useMemo(
    () => ({ brand, model, size, discipline }),
    [brand, model, size, discipline],
  );

  if (!slot) return null;

  const label = renderSlotText(slot.buttonTextTemplate, ctx);
  if (!label) return null;

  const handleClick = () => {
    trackEvent('cpa_button_click', { brand, model, size, discipline });
    void postSlotClick(slot.mode, ctx);
    const target = buildSlotUrl(slot.urlTemplate, ctx, slot.eridLabel);
    if (target) openExternalUrl(target);
    else openTelegramUrl(buildSlotGoUrl(ctx));
  };

  return (
    <div className="space-y-1">
      <button
        type="button"
        onClick={handleClick}
        className="w-full rounded-xl border border-accent bg-accent/10 px-4 py-2.5 text-[11px] font-semibold leading-snug text-accent transition active:opacity-80"
      >
        {label}
      </button>
      {slot.eridLabel ? (
        <p className="px-1 text-[10px] leading-snug text-muted">{slot.eridLabel}</p>
      ) : null}
    </div>
  );
}

export default CommercialSlotCta;

