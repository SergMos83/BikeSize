import type { ThemeMode } from '../theme/useTheme';

export interface ThemeToggleProps {
  theme: ThemeMode;
  onToggle: () => void;
}

/** `☀️ / 🌙` header switch, synced with `Telegram.WebApp.colorScheme`. */
export function ThemeToggle({ theme, onToggle }: ThemeToggleProps) {
  const label =
    theme === 'dark' ? 'Включить светлую тему' : 'Включить темную тему';
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={label}
      title={label}
      className="h-9 w-9 shrink-0 rounded-full bg-card text-base leading-none ring-1 ring-line transition active:scale-95"
    >
      {theme === 'dark' ? '☀️' : '🌙'}
    </button>
  );
}

export default ThemeToggle;
