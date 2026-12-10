import { useCallback, useMemo } from 'react';
import { TIRE_BOT_URL } from '../config/appConfig';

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

/** Haptic impact strength exposed by the client (`impactOccurred`). */
export type TelegramHapticImpact = 'light' | 'medium' | 'heavy' | 'rigid' | 'soft';

export interface TelegramWebApp {
  initData?: string;
  initDataUnsafe?: { user?: TelegramWebAppUser };
  /** Active client color scheme (Bot API 7.x+). */
  colorScheme?: 'light' | 'dark';
  HapticFeedback?: {
    selectionChanged?: () => void;
    impactOccurred?: (style: TelegramHapticImpact) => void;
    notificationOccurred?: (type: TelegramHapticNotification) => void;
  };
  openTelegramLink?: (url: string) => void;
  /** Opens an external http(s) link in the in-app browser. */
  openLink?: (url: string) => void;
  /** Bot API 8.x accepts a callback; older clients return nothing. */
  openInvoice?: (url: string, callback?: (status: string) => void) => void | Promise<string>;
  onEvent?: (event: string, handler: () => void) => void;
  offEvent?: (event: string, handler: () => void) => void;
  ready?: () => void;
  expand?: () => void;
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

  /** Light impact for the measurement steppers (`impactOccurred('light')`). */
  const hapticImpact = useCallback(
    (style: TelegramHapticImpact = 'light') => {
      tg?.HapticFeedback?.impactOccurred?.(style);
    },
    [tg],
  );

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

  /**
   * Opens an external advertiser / partner URL. Inside Telegram the client's
   * in-app browser (`openLink`) is used; a plain browser falls back to a tab.
   */
  const openExternalUrl = useCallback(
    (url: string) => {
      if (tg?.openLink) {
        tg.openLink(url);
        return;
      }
      if (typeof window === 'undefined') return;
      try {
        window.open(url, '_blank', 'noopener,noreferrer');
      } catch {
        /* webview blocked the tab — nothing else we can do */
      }
    },
    [tg],
  );

  /**
   * «Давление в шинах» → the tire-pressure mini app.
   *
   * The deep link is `{TIRE_BOT_URL}?startapp=discipline_<discipline>` and it is
   * opened with `Telegram.WebApp.openTelegramLink`; a plain browser (or a client
   * without the method) falls back to a new tab.
   */
  const openTirePressureCalculator = useCallback(
    (discipline: string) => {
      const url = `${TIRE_BOT_URL}?startapp=discipline_${encodeURIComponent(discipline)}`;
      if (tg?.openTelegramLink) {
        tg.openTelegramLink(url);
        return;
      }
      if (typeof window === 'undefined') return;
      try {
        window.open(url, '_blank', 'noopener,noreferrer');
      } catch {
        /* webview blocked the tab — nothing else we can do */
      }
    },
    [tg],
  );

  return {
    tg,
    user,
    initData,
    hapticSelection,
    hapticImpact,
    hapticNotification,
    openTelegramUrl,
    openExternalUrl,
    openTirePressureCalculator,
  };
}

export default useTelegram;
