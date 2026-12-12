import { useTelegram } from '../../../shared/telegram/useTelegram';

export interface ProModeToggleProps {
  active: boolean;
  onToggle: (next: boolean) => void;
}

/**
 * High-contrast `Pro-режим` pill of the «Замеры тела» header.
 *
 * The old 4×4 checkbox was almost invisible on a phone, so the toggle is now a
 * full pill with a sliding dot: accent border + soft accent fill while Pro is
 * on, a clean neutral pill while it is off. `aria-pressed` exposes the state to
 * screen readers and to the regression suite.
 */
export function ProModeToggle({ active, onToggle }: ProModeToggleProps) {
  const { hapticSelection } = useTelegram();

  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label="Pro-режим"
      data-pro-toggle={active ? 'active' : 'inactive'}
      onClick={() => {
        hapticSelection();
        onToggle(!active);
      }}
      className={`flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold transition active:scale-95 ${
        active
          ? 'border-accent bg-accent/15 text-accent shadow-[0_0_0_1px_rgba(46,139,230,0.25)]'
          : 'border-line bg-soft text-muted'
      }`}
    >
      <span
        aria-hidden="true"
        className={`relative h-3.5 w-7 rounded-full transition-colors ${
          active ? 'bg-accent' : 'bg-line'
        }`}
      >
        <span
          className={`absolute left-0.5 top-0.5 h-2.5 w-2.5 rounded-full transition-transform ${
            active ? 'translate-x-3 bg-white' : 'bg-card'
          }`}
        />
      </span>
      <span>Pro-режим</span>
    </button>
  );
}

export default ProModeToggle;
