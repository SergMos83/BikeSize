import {
  dimensionHint,
  FIT_DIMENSION_CARDS,
  type ActiveFitDimension,
  type FitDimensionCardId,
} from './fitDimensionsMeta';

export interface FitDimensionButtonsProps {
  activeDimension: ActiveFitDimension;
  saddleHeightMm: number;
  crankLengthMm: number;
  stemRangeMm: [number, number];
  /** Inseam the fit was computed with — interpolated into the formula hints. */
  inseamCm: number;
  /** Saddle correction of a crank override (mm); 0 / unset keeps the clean hint. */
  crankSaddleDeltaMm?: number;
  onSelect: (id: FitDimensionCardId) => void;
}

const CARD_BASE =
  'flex flex-col items-center rounded-xl px-2 py-2 text-center transition-colors active:opacity-80';
const CARD_IDLE = 'bg-soft text-ink ring-1 ring-line';
/** Active card mirrors the orange overlay drawn on the bike. */
const CARD_ACTIVE = 'bg-[#F97316]/10 text-[#F97316] ring-2 ring-[#F97316]';

/**
 * The three personal fit targets as accessible toggle buttons plus the
 * beginner-friendly explanation of the currently selected dimension.
 *
 * Pressing the active card again returns to the default `СТЭК` / `РИЧ` view
 * (`toggleDimension` in the metadata module).
 */
export function FitDimensionButtons({
  activeDimension,
  saddleHeightMm,
  crankLengthMm,
  stemRangeMm,
  inseamCm,
  crankSaddleDeltaMm,
  onSelect,
}: FitDimensionButtonsProps) {
  const values: Record<FitDimensionCardId, string> = {
    saddle: `${saddleHeightMm}`,
    crank: `${crankLengthMm}`,
    stem: `${stemRangeMm[0]}–${stemRangeMm[1]}`,
  };
  const hint = dimensionHint(activeDimension, {
    saddleHeightMm,
    crankLengthMm,
    stemRangeMm,
    inseamCm,
    crankSaddleDeltaMm,
  });

  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-3 gap-2">
        {FIT_DIMENSION_CARDS.map(({ id, label }) => {
          const isActive = activeDimension === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={isActive}
              data-dimension-button={id}
              onClick={() => onSelect(id)}
              className={`${CARD_BASE} ${isActive ? CARD_ACTIVE : CARD_IDLE}`}
            >
              <span className="whitespace-nowrap text-[9px] font-semibold uppercase tracking-wide">
                {label}
              </span>
              <span className="whitespace-nowrap text-sm font-bold leading-tight tabular-nums">
                {values[id]}
              </span>
            </button>
          );
        })}
      </div>

      <p
        data-testid="dimension-hint"
        aria-live="polite"
        className={`rounded-lg border-l-2 bg-soft px-2.5 py-1.5 text-[10px] leading-snug text-ink ${
          activeDimension === 'stack_reach' ? 'border-accent' : 'border-[#F97316]'
        }`}
      >
        {hint}
      </p>
    </div>
  );
}

export default FitDimensionButtons;
