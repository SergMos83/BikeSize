import { useTelegram } from '../telegram/useTelegram';

export interface StepperProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  /** Unit shown next to the value (e.g. `EU`). */
  unit?: string;
  hint?: string;
  /**
   * Haptic style of the `−` / `+` buttons: body measurements use a light impact,
   * frame sizes use `selectionChanged()`.
   */
  haptic?: 'impact' | 'selection';
  onChange: (next: number) => void;
}

/** Compact `− value +` control for the Pro-mode foot size. */
export function Stepper({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  hint,
  haptic = 'selection',
  onChange,
}: StepperProps) {
  const { hapticImpact, hapticSelection } = useTelegram();
  const pulse = () => (haptic === 'impact' ? hapticImpact('light') : hapticSelection());
  const set = (next: number) => {
    const clamped = Math.min(max, Math.max(min, Math.round(next)));
    if (clamped === value) return;
    pulse();
    onChange(clamped);
  };
  const buttonClass =
    'flex h-9 w-9 items-center justify-center rounded-lg bg-soft text-lg font-bold text-ink ring-1 ring-line disabled:opacity-40';

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-[11px] font-medium text-muted">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={`Уменьшить: ${label}`}
          disabled={value <= min}
          onClick={() => set(value - step)}
          className={buttonClass}
        >
          −
        </button>
        <div className="flex h-9 w-20 items-center justify-center gap-1 rounded-lg border border-line bg-soft px-1.5">
          <input
            id={id}
            type="number"
            min={min}
            max={max}
            step={step}
            value={value}
            onChange={(event) => {
              const next = Number(event.target.value);
              if (!Number.isNaN(next)) set(next);
            }}
            className="ym-hide-content w-9 bg-transparent text-center text-sm font-semibold tabular-nums text-ink outline-none"
          />
          {unit ? (
            <span className="shrink-0 text-[11px] font-semibold text-muted">{unit}</span>
          ) : null}
        </div>
        <button
          type="button"
          aria-label={`Увеличить: ${label}`}
          disabled={value >= max}
          onClick={() => set(value + step)}
          className={buttonClass}
        >
          +
        </button>
      </div>
      {hint ? <p className="text-[10px] leading-snug text-muted">{hint}</p> : null}
    </div>
  );
}

export default Stepper;
