import { useCallback, useMemo } from 'react';

/** Minimal surface of the Telegram WebApp SDK we rely on. */
export interface TelegramWebAppUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  language_code?: string;
}

/** Haptic notification kinds exposed by the client. */
export type TelegramHapticNotification = 'success' | 'warning' | 'error';

export interface TelegramWebApp {
  initData?: string;
  initDataUnsafe?: { user?: TelegramWebAppUser };
  HapticFeedback?: {
    selectionChanged?: () => void;
    notificationOccurred?: (type: TelegramHapticNotification) => void;
  };
  openTelegramLink?: (url: string) => void;
  openLink?: (url: string) => void;
  /** Bot API 8.x accepts a callback; older clients return nothing. */
  openInvoice?: (url: string, callback?: (status: string) => void) => void | Promise<string>;
}

/** Event fired in a plain browser when a Telegram deep-link cannot be opened. */
export const TELEGRAM_LINK_FALLBACK_EVENT = 'bikesize:open-link';

type TelegramHost = Window & { Telegram?: { WebApp?: TelegramWebApp } };

/** Returns the WebApp instance or `undefined` outside Telegram. */
export function getTelegramWebApp(): TelegramWebApp | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as TelegramHost).Telegram?.WebApp;
}

export function useTelegram() {
  const tg = useMemo(() => getTelegramWebApp(), []);
  const user = tg?.initDataUnsafe?.user;
  const initData = tg?.initData || '';

  const hapticSelection = useCallback(() => {
    tg?.HapticFeedback?.selectionChanged?.();
  }, [tg]);

  const hapticNotification = useCallback(
    (type: TelegramHapticNotification) => {
      tg?.HapticFeedback?.notificationOccurred?.(type);
    },
    [tg],
  );

  /**
   * Opens any `https://t.me/...` deep link inside the Telegram client.
   * A plain browser (or an old client) falls back to a new tab plus the
   * `bikesize:open-link` event, so the app keeps a hook for a custom handler.
   */
  const openTelegramUrl = useCallback(
    (url: string) => {
      if (tg?.openTelegramLink) {
        tg.openTelegramLink(url);
        return;
      }
      if (tg?.openLink) {
        tg.openLink(url);
        return;
      }
      if (typeof window === 'undefined') return;
      window.dispatchEvent(new CustomEvent(TELEGRAM_LINK_FALLBACK_EVENT, { detail: { url } }));
      try {
        window.open(url, '_blank', 'noopener,noreferrer');
      } catch {
        /* webview blocked the tab; the event above is all we can do */
      }
    },
    [tg],
  );

  const openTirePressureCalculator = useCallback(
    (discipline: string, bikeModel?: string) => {
      const params = new URLSearchParams({ startapp: `pressure_${discipline}` });
      if (bikeModel) params.set('bike', bikeModel);
      const base = typeof window === 'undefined' ? '' : `${window.location.origin}${window.location.pathname}`;
      openTelegramUrl(`${base}?${params.toString()}`);
    },
    [openTelegramUrl],
  );

  return {
    tg,
    user,
    initData,
    hapticSelection,
    hapticNotification,
    openTelegramUrl,
    openTirePressureCalculator,
  };
}

export default useTelegram;
