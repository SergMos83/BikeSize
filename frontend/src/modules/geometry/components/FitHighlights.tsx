import type { RiderProfile } from '../types/geometry.types';
import type { FitResult } from '../math/calculator';
import {
  DISCIPLINE_OPTIONS,
  REACH_EXPLANATION,
  REACH_INFO_TITLE,
  REACH_TERM,
  STACK_EXPLANATION,
  STACK_INFO_TITLE,
  STACK_TERM,
  STACK_TERM_SENTENCE,
  REACH_TERM_SENTENCE,
} from '../math/fitTerms';
import BikeSvgVisualizer from './BikeSvgVisualizer';
import FitDimensionButtons from './FitDimensionButtons';
import FitWarnings from './FitWarnings';
import InfoTooltip from './InfoTooltip';
import type { ActiveFitDimension, FitDimensionCardId } from './fitDimensionsMeta';

export interface FitHighlightsProps {
  profile: RiderProfile;
  result: FitResult;
  /** Currently highlighted personal dimension (owned by the results card). */
  activeDimension: ActiveFitDimension;
  onSelectDimension: (id: FitDimensionCardId) => void;
}

/**
 * Headline block of the results card: big СТЭК / РИЧ numbers, the recommended
 * frame size, the blueprint bike drawing with callouts, the saddle / cranks /
 * stem grid, the toe-overlap status and the advisory chips.
 */
export function FitHighlights({
  profile,
  result,
  activeDimension,
  onSelectDimension,
}: FitHighlightsProps) {
  const disciplineLabel =
    DISCIPLINE_OPTIONS.find((option) => option.id === profile.discipline)?.label ?? '';
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">
          Результат подбора
        </p>
        <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[9px] font-bold text-accent">
          {disciplineLabel}
        </span>
      </div>
      <div className="flex items-start justify-between gap-2">
        <div className="flex gap-5">
          <div>
            <div className="flex items-center gap-1">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">
                {STACK_TERM}
              </p>
              <InfoTooltip
                title={STACK_INFO_TITLE}
                text={STACK_EXPLANATION}
                label={`Что такое ${STACK_TERM_SENTENCE}`}
              />
            </div>
            <p className="text-3xl font-black leading-none tabular-nums text-accent">
              {result.targetStackMm}
              <span className="ml-1 text-[11px] font-semibold text-muted">мм</span>
            </p>
          </div>
          <div>
            <div className="flex items-center gap-1">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">
                {REACH_TERM}
              </p>
              <InfoTooltip
                title={REACH_INFO_TITLE}
                text={REACH_EXPLANATION}
                label={`Что такое ${REACH_TERM_SENTENCE}`}
                align="center"
              />
            </div>
            <p className="text-3xl font-black leading-none tabular-nums text-accent">
              {result.targetReachMm}
              <span className="ml-1 text-[11px] font-semibold text-muted">мм</span>
            </p>
          </div>
        </div>
        <div className="rounded-xl bg-soft px-3 py-1.5 text-center ring-1 ring-line">
          <p className="text-[9px] uppercase tracking-wide text-muted">Ростовка</p>
          <p className="text-sm font-black leading-tight text-ink">{result.recommendedSizeLabel}</p>
        </div>
      </div>

      {result.secondarySizeLabel ? (
        <p className="rounded-lg border-l-2 border-amber-500 bg-soft px-2.5 py-1.5 text-[10px] leading-snug text-ink">
          Между размерами: также подойдет {result.secondarySizeLabel} — меньшая рама маневреннее,
          большая стабильнее
        </p>
      ) : null}

      <div className="rounded-xl p-1">
        <BikeSvgVisualizer
          stackMm={result.targetStackMm}
          reachMm={result.targetReachMm}
          saddleHeightMm={result.saddleHeightMm}
          crankLengthMm={result.crankLengthMm}
          discipline={profile.discipline}
          activeDimension={activeDimension}
          stemRangeMm={result.stemRangeMm}
        />
      </div>

      <FitDimensionButtons
        activeDimension={activeDimension}
        saddleHeightMm={result.saddleHeightMm}
        crankLengthMm={result.crankLengthMm}
        stemRangeMm={result.stemRangeMm}
        inseamCm={result.inseamCm}
        crankSaddleDeltaMm={result.crankFitAdjustments?.saddleDeltaMm}
        onSelect={onSelectDimension}
      />

      <FitWarnings result={result} discipline={profile.discipline} />
    </section>
  );
}

export default FitHighlights;
