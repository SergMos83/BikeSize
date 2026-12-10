import { useCallback, useEffect, useState } from 'react';
import { useTelegram } from '../../../shared/telegram/useTelegram';
import { trackEvent } from '../../../shared/analytics/trackEvent';
import {
  buildSlotGoUrl,
  fetchCommercialSlot,
  postSlotClick,
  type CommercialSlot,
  type SlotContext,
} from '../services/slot';

/** Slot state shared by the `💸` buttons of the results list and the bottom sheet. */
export interface CommercialSlotState {
  slot: CommercialSlot | null;
  /** `true` only while `CommercialSlotConfig.is_active` is set server-side. */
  isActive: boolean;
  eridLabel: string | null;
  /** `💸` handler: `cpa_button_click` goal → CTR row → `/api/v1/go` in Telegram. */
  openGo: (ctx: SlotContext) => void;
}

/**
 * Reads `GET /api/v1/config/commercial-slot` once and exposes the sanitized
 * `/go` opener. Nothing is rendered and nothing is logged while the slot is
 * switched off, so an empty config never produces a dead button.
 */
export function useCommercialSlot(): CommercialSlotState {
  const { openExternalUrl } = useTelegram();
  const [slot, setSlot] = useState<CommercialSlot | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetchCommercialSlot(controller.signal).then((next) => {
      if (!controller.signal.aborted) setSlot(next);
    });
    return () => controller.abort();
  }, []);

  const openGo = useCallback(
    (ctx: SlotContext) => {
      if (!slot) return;
      trackEvent('cpa_button_click', {
        brand: ctx.brand,
        model: ctx.model,
        size: ctx.size,
        discipline: ctx.discipline,
      });
      void postSlotClick(slot.mode, ctx);
      openExternalUrl(buildSlotGoUrl(ctx));
    },
    [slot, openExternalUrl],
  );

  return { slot, isActive: slot !== null, eridLabel: slot?.eridLabel ?? null, openGo };
}

export default useCommercialSlot;
