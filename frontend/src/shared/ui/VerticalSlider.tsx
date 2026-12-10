import { useTelegram } from '../telegram/useTelegram';

export interface VerticalSliderProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  /** Renders the current value (already includes the unit). */
  display: string;
  disabled?: boolean;
  /** Short caption under the column. */
  hint?: string;
  onChange: (next: number) => void;
}

/** Rounds to the slider step and clamps into [min, max]. */
export function clampToStep(value: number, min: number, max: number, step: number): number {
  const rounded = Math.round(value / step) * step;
  const fixed = Number(rounded.toFixed(step < 1 ? 1 : 0));
  return Math.min(max, Math.max(min, fixed));
}

/**
 * Thin vertical slider (`4px` track) with `+` / `−` buttons, used for the
 * symmetric body-measurement card. The native range input is rotated so every
 * Chromium / WebKit webview renders the same 4px track.
 */
export function VerticalSlider({
  id,
  label,
  value,
  min,
  max,
  step,
  display,
  disabled = false,
  hint,
  onChange,
}: VerticalSliderProps) {
  const { hapticImpact } = useTelegram();
  const nudge = (delta: number) => {
    if (disabled) return;
    hapticImpact('light');
    onChange(clampToStep(value + delta, min, max, step));
  };

  const buttonClass =
    'flex h-7 w-7 items-center justify-center rounded-full bg-soft text-sm font-bold text-ink ring-1 ring-line disabled:opacity-40';

  return (
    <div className="flex w-[68px] shrink-0 flex-col items-center gap-1.5">
      <p className="h-3 whitespace-nowrap text-center text-[9px] font-semibold leading-none tracking-tight text-muted">
        {label}
      </p>
      <p className={`text-xs font-black tabular-nums ${disabled ? 'text-muted' : 'text-accent'}`}>
        {display}
      </p>
      <button
        type="button"
        aria-label={`Увеличить: ${label}`}
        disabled={disabled || value >= max}
        onClick={() => nudge(step)}
        className={buttonClass}
      >
        +
      </button>
      <div className="relative h-36 w-9">
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          aria-label={label}
          onChange={(event) => onChange(Number(event.target.value))}
          className="thin-range absolute left-1/2 top-1/2 h-2 w-[136px] -translate-x-1/2 -translate-y-1/2 -rotate-90 cursor-pointer"
          style={{ width: '136px' }}
        />
      </div>
      <button
        type="button"
        aria-label={`Уменьшить: ${label}`}
        disabled={disabled || value <= min}
        onClick={() => nudge(-step)}
        className={buttonClass}
      >
        −
      </button>
      {hint ? (
        <p className="whitespace-nowrap text-center text-[9px] leading-tight text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export default VerticalSlider;
