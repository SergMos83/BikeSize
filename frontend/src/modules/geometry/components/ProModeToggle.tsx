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
          ? 'border-accent bg-accent/20 text-accent shadow-[0_0_0_1px_rgba(46,139,230,0.35)]'
          : // Neutral silver pill, but crisp in both palettes: a light-gray
            // outline + elevated fill on the dark card, a darker outline on white.
            'border-slate-300/75 bg-white/[0.08] text-slate-100 shadow-[0_1px_2px_rgba(0,0,0,0.25)] light:border-slate-500/80 light:bg-slate-900/[0.06] light:text-slate-700'
      }`}
    >
      <span
        aria-hidden="true"
        className={`relative h-3.5 w-7 rounded-full transition-colors ${
          active ? 'bg-accent' : 'bg-slate-400/45 light:bg-slate-400/60'
        }`}
      >
        <span
          className={`absolute left-0.5 top-0.5 h-2.5 w-2.5 rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.35)] transition-transform light:bg-slate-700 ${
            active ? 'translate-x-3 light:bg-white' : ''
          }`}
        />
      </span>
      <span>Pro-режим</span>
    </button>
  );
}

export default ProModeToggle;
