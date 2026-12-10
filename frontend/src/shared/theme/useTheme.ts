/**
 * Light / dark theme for UI v2.
 *
 * Priority: saved choice (`localStorage`) → `Telegram.WebApp.colorScheme` →
 * `prefers-color-scheme` → dark. The chosen mode is mirrored onto the
 * `<html class="theme-light">` hook that owns the CSS variables in `index.css`,
 * and a live `themeChanged` listener keeps the app in sync when the user flips
 * the Telegram client theme.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTelegram } from '../telegram/useTelegram';

/** Natively reads `colorScheme`; declared here to keep the SDK type untouched. */
type ThemedWebApp = {
  colorScheme?: 'light' | 'dark';
  onEvent?: (event: string, handler: () => void) => void;
  offEvent?: (event: string, handler: () => void) => void;
};

export type ThemeMode = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'bikesize.theme.v1';

/** Reads the stored preference defensively (private mode may throw). */
function readStoredTheme(): ThemeMode | null {
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

/** Resolves the first paint theme. */
export function resolveInitialTheme(webApp?: ThemedWebApp): ThemeMode {
  const stored = typeof window === 'undefined' ? null : readStoredTheme();
  if (stored) return stored;
  const clientScheme = webApp?.colorScheme;
  if (clientScheme === 'light' || clientScheme === 'dark') return clientScheme;
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: light)').matches) {
    return 'light';
  }
  return 'dark';
}

/** Applies the theme class to `<html>`; only an explicit choice is persisted. */
function applyTheme(theme: ThemeMode, persist: boolean): void {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('theme-light', theme === 'light');
  if (!persist) return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* storage disabled — the current session still renders correctly */
  }
}

export function useTheme() {
  const { tg } = useTelegram();
  const webApp = tg as ThemedWebApp | undefined;
  const [theme, setTheme] = useState<ThemeMode>(() => resolveInitialTheme(webApp));
  /** `true` once the rider flips the switch themselves. */
  const manual = useRef(false);

  useEffect(() => {
    applyTheme(theme, manual.current);
  }, [theme]);

  // Telegram flips the client theme; follow it until the user chose manually.
  useEffect(() => {
    const handler = () => {
      const scheme = webApp?.colorScheme;
      if (!manual.current && (scheme === 'light' || scheme === 'dark')) setTheme(scheme);
    };
    webApp?.onEvent?.('themeChanged', handler);
    return () => webApp?.offEvent?.('themeChanged', handler);
  }, [webApp]);

  const toggle = useCallback(() => {
    manual.current = true;
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  return { theme, toggle };
}

export default useTheme;
