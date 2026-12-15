import { useState } from 'react';
import type { MatchedBike, RiderProfile } from '../types/geometry.types';
import type { FitResult } from '../math/calculator';
import { REACH_TERM, STACK_TERM } from '../math/fitTerms';
import { useTelegram } from '../../../shared/telegram/useTelegram';
import { useCommercialSlot } from '../../commercial/hooks/useCommercialSlot';
import CrankFitTips from './CrankFitTips';
import FitHighlights from './FitHighlights';
import MatchList from './MatchList';
import ShareResultButton from './ShareResultButton';
import {
  toggleDimension,
  type ActiveFitDimension,
  type FitDimensionCardId,
} from './fitDimensionsMeta';

export interface FitResultsCardProps {
  profile: RiderProfile;
  result: FitResult;
  matches: MatchedBike[];
  isLoadingMatches: boolean;
  /** Row tap → «База и сравнение» with the bike preselected in the blue slot. */
  onSelectMatch: (bike: MatchedBike) => void;
  /** «Посмотреть все подходящие модели» → catalog tab with «Под мой рост». */
  onOpenCatalog: () => void;
}

/** DOM id the sticky summary pill scrolls to. */
export const RESULTS_ID = 'fit-results';

/**
 * The blue-bordered results card.
 *
 * Big СТЭК / РИЧ numbers, the size badge and the blueprint bike, the top-3
 * matching bikes with their `💸` market buttons and the full-width share action.
 * The old «Байк мечты» box is gone — the catalog tab covers it.
 */
export function FitResultsCard({
  profile,
  result,
  matches,
  isLoadingMatches,
  onSelectMatch,
  onOpenCatalog,
}: FitResultsCardProps) {
  const { hapticImpact } = useTelegram();
  const slot = useCommercialSlot();
  // `stack_reach` keeps the clean default blueprint; a second tap resets it.
  const [activeDimension, setActiveDimension] = useState<ActiveFitDimension>('stack_reach');

  const selectDimension = (id: FitDimensionCardId) => {
    hapticImpact('light');
    setActiveDimension((current) => toggleDimension(current, id));
  };

  const openMarket = (bike: MatchedBike) =>
    slot.openGo({
      brand: bike.brand,
      model: bike.model,
      size: bike.sizeLabel,
      discipline: profile.discipline,
    });

  const eridCaption =
    slot.isActive && slot.eridLabel
      ? `Иконка 💸 — поиск модели на Яндекс Маркете. ${slot.eridLabel}`
      : undefined;

  return (
    <section
      id={RESULTS_ID}
      className="scroll-mt-4 space-y-3 rounded-2xl border border-accent bg-card p-3"
    >
      <FitHighlights
        profile={profile}
        result={result}
        activeDimension={activeDimension}
        onSelectDimension={selectDimension}
      />

      <CrankFitTips adjustments={result.crankFitAdjustments} />

      {result.alternativeSizeLabel ? (
        <div
          data-testid="alternative-size"
          className="flex flex-wrap items-center gap-1.5 rounded-xl bg-soft px-2.5 py-1.5 ring-1 ring-line"
        >
          <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-black text-white">
            {result.recommendedSizeLabel}
          </span>
          <span className="rounded-full bg-card px-2 py-0.5 text-[10px] font-semibold text-ink ring-1 ring-line">
            + {result.alternativeSizeLabel}
          </span>
          {result.alternativeHint ? (
            <span className="text-[10px] leading-snug text-muted">{result.alternativeHint}</span>
          ) : null}
        </div>
      ) : null}

      <div className="space-y-1.5 border-t border-line pt-2">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">
          Подходящие модели из базы
        </p>
        <MatchList
          matches={matches}
          isLoading={isLoadingMatches}
          onSelect={onSelectMatch}
          onCpa={slot.isActive ? openMarket : undefined}
          caption={eridCaption}
        />
        <button
          type="button"
          onClick={onOpenCatalog}
          className="w-full py-1 text-left text-[11px] font-semibold text-accent active:opacity-80"
        >
          Посмотреть все подходящие модели →
        </button>
      </div>

      <div className="border-t border-line pt-2">
        <ShareResultButton profile={profile} result={result} topMatch={matches[0]} />
      </div>

      <p className="px-1 text-[10px] leading-snug text-muted">
        {STACK_TERM} и {REACH_TERM} — целевые миллиметры рамы: с ними можно искать любую модель в
        магазине, даже если её нет в нашей базе
      </p>

      <p
        data-testid="fit-baseline-note"
        className="px-1 text-[10px] leading-snug text-muted"
      >
        Стартовый биомеханический ориентир, а не замена очному байкфиту. Итоговую посадку
        настраивают кольцами под выносом и длиной выноса.
      </p>
    </section>
  );
}

export default FitResultsCard;
