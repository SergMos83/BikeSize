import {
  CRANK_MAX_MM,
  CRANK_MIN_MM,
  CRANK_PRESETS_MM,
  CRANK_STEP_MM,
  clampCrankMm,
  formatCrankMm,
} from '../math/crankFitAdjustments';
import { useTelegram } from '../../../shared/telegram/useTelegram';

export interface CrankLengthControlProps {
  /** Anthropometric recommendation (`result.crankLengthMm` by default). */
  recommendedCrankMm: number;
  /** Currently selected crank length (mm). */
  selectedCrankMm: number;
  /** `undefined` resets the override back to the recommendation. */
  onChange: (next: number | undefined) => void;
}

const STEP_BUTTON =
  'flex h-8 w-8 items-center justify-center rounded-lg bg-soft text-base font-bold text-ink ring-1 ring-line disabled:opacity-40';
const PILL_IDLE = 'bg-card text-ink ring-1 ring-line';
const PILL_ACTIVE = 'bg-accent text-white ring-1 ring-accent';

/**
 * «Длина шатунов» control: a compact `[ − ] <crankMm> мм [ + ]` stepper
 * (2.5 mm step, 150–180 mm), quick preset pills (160 / 165 / 170 / 172.5 / 175)
 * and a «Сбросить (рек. XXX мм)» link once the rider overrides the
 * anthropometric recommendation.
 */
export function CrankLengthControl({
  recommendedCrankMm,
  selectedCrankMm,
  onChange,
}: CrankLengthControlProps) {
  const { hapticImpact } = useTelegram();
  const isModified = selectedCrankMm !== recommendedCrankMm;

  const select = (value: number) => {
    const next = clampCrankMm(value);
    if (next === selectedCrankMm) return;
    hapticImpact('light');
    onChange(next);
  };

  return (
    <section
      data-testid="crank-length-control"
      className="space-y-2 rounded-2xl bg-card p-3 ring-1 ring-line"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold text-muted">Длина шатунов</p>
        <p className="text-[10px] text-muted">рек. {formatCrankMm(recommendedCrankMm)} мм</p>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Уменьшить длину шатунов"
          disabled={selectedCrankMm <= CRANK_MIN_MM}
          onClick={() => select(selectedCrankMm - CRANK_STEP_MM)}
          className={STEP_BUTTON}
        >
          −
        </button>
        <div className="flex h-8 min-w-[74px] items-center justify-center gap-1 rounded-lg bg-soft px-2 ring-1 ring-line">
          <span className="text-sm font-bold tabular-nums text-ink">
            {formatCrankMm(selectedCrankMm)}
          </span>
          <span className="text-[10px] font-semibold text-muted">мм</span>
        </div>
        <button
          type="button"
          aria-label="Увеличить длину шатунов"
          disabled={selectedCrankMm >= CRANK_MAX_MM}
          onClick={() => select(selectedCrankMm + CRANK_STEP_MM)}
          className={STEP_BUTTON}
        >
          +
        </button>
        {isModified ? (
          <button
            type="button"
            onClick={() => {
              hapticImpact('light');
              onChange(undefined);
            }}
            className="ml-auto text-[10px] font-semibold text-accent active:opacity-80"
          >
            Сбросить (рек. {formatCrankMm(recommendedCrankMm)} мм)
          </button>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {CRANK_PRESETS_MM.map((preset) => {
          const active = Math.abs(preset - selectedCrankMm) < 0.01;
          return (
            <button
              key={preset}
              type="button"
              aria-pressed={active}
              data-crank-preset={preset}
              onClick={() => select(preset)}
              className={`rounded-full px-2.5 py-1 text-[10px] font-semibold tabular-nums transition active:opacity-80 ${
                active ? PILL_ACTIVE : PILL_IDLE
              }`}
            >
              {formatCrankMm(preset)}
            </button>
          );
        })}
      </div>
    </section>
  );
}

export default CrankLengthControl;
