import { useTelegram } from '../../../shared/telegram/useTelegram';

export interface FrameSizeStepperProps {
  /** Current size label of the slot (`M (54)`). */
  label: string;
  /** Zero-based index inside the family ladder. */
  index: number;
  /** Number of sizes in the family. */
  count: number;
  accent: 'blue' | 'orange';
  onStep: (delta: number) => void;
}

/**
 * Full-width frame size stepper `[ − ]   M (54)   [ + ]`.
 *
 * Each tap fires `selectionChanged()` — frame sizes are a discrete choice, not a
 * continuous measurement.
 */
export function FrameSizeStepper({ label, index, count, accent, onStep }: FrameSizeStepperProps) {
  const { hapticSelection } = useTelegram();
  const step = (delta: number) => {
    hapticSelection();
    onStep(delta);
  };
  const accentText = accent === 'orange' ? 'text-orange-500' : 'text-accent';
  const buttonClass =
    'flex h-10 w-11 shrink-0 items-center justify-center rounded-xl bg-soft text-lg font-bold text-ink ring-1 ring-line active:opacity-80 disabled:opacity-30';

  return (
    <div className="flex items-stretch gap-1.5">
      <button
        type="button"
        aria-label="Предыдущий размер"
        disabled={index <= 0}
        onClick={() => step(-1)}
        className={buttonClass}
      >
        −
      </button>
      <div className="flex min-w-0 flex-1 flex-col items-center justify-center rounded-xl bg-soft px-2 py-1 ring-1 ring-line">
        <p className={`truncate text-base font-black leading-tight tabular-nums ${accentText}`}>
          {label}
        </p>
        <p className="text-[9px] leading-tight text-muted">
          {count > 1 ? `${index + 1} из ${count}` : 'единственный размер'}
        </p>
      </div>
      <button
        type="button"
        aria-label="Следующий размер"
        disabled={index >= count - 1}
        onClick={() => step(1)}
        className={buttonClass}
      >
        +
      </button>
    </div>
  );
}

export default FrameSizeStepper;
