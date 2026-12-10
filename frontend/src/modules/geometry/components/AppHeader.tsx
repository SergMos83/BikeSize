import type { ThemeMode } from '../../../shared/theme/useTheme';
import ThemeToggle from '../../../shared/ui/ThemeToggle';

export interface AppHeaderProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
}

/** App title plus the ☀️ / 🌙 switch (synced with the Telegram color scheme). */
export function AppHeader({ theme, onToggleTheme }: AppHeaderProps) {
  return (
    <header className="flex items-start justify-between gap-3 px-1">
      <div className="min-w-0">
        <h1 className="text-xl font-black leading-tight tracking-tight text-ink">Велогараж</h1>
        <p className="text-[11px] leading-snug text-muted">
          Подбор рамы и сравнение геометрии по вашим меркам
        </p>
      </div>
      <ThemeToggle theme={theme} onToggle={onToggleTheme} />
    </header>
  );
}

export default AppHeader;
