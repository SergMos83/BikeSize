import type { DreamBenchmark, MatchedBike, RiderProfile } from '../types/geometry.types';
import type { FitResult } from '../math/calculator';
import { REACH_TERM, STACK_TERM } from '../math/fitTerms';
import { useTelegram } from '../../../shared/telegram/useTelegram';
import ShareResultButton from './ShareResultButton';
import FitHighlights from './FitHighlights';
import MatchList from './MatchList';
import DreamBikeBlock from './DreamBikeBlock';
import CommercialSlotCta from '../../commercial/components/CommercialSlotCta';

export interface FitResultsCardProps {
  profile: RiderProfile;
  result: FitResult;
  matches: MatchedBike[];
  dreamBike: DreamBenchmark | null;
  isLoadingMatches: boolean;
}

/**
 * The blue-bordered results card: geometry highlights, live matches, the Dream
 * Bike pairing, the commercial slot, the tire-pressure deep link and the
 * copy-for-chat action.
 */
export function FitResultsCard({
  profile,
  result,
  matches,
  dreamBike,
  isLoadingMatches,
}: FitResultsCardProps) {
  const { openTirePressureCalculator } = useTelegram();
  const top = matches[0];

  return (
    <section id="fit-results" className="scroll-mt-4 space-y-3 rounded-2xl border border-accent bg-card p-3">
      <FitHighlights profile={profile} result={result} />

      <div className="space-y-3">
        <MatchList matches={matches} isLoading={isLoadingMatches} />
        <DreamBikeBlock dreamBike={dreamBike} />

        <CommercialSlotCta
          brand={top?.brand ?? ''}
          model={top?.model ?? ''}
          size={top?.sizeLabel ?? result.recommendedSizeLabel}
          discipline={profile.discipline}
        />

        <div className="space-y-2 border-t border-line pt-2">
          <button
            type="button"
            onClick={() => openTirePressureCalculator(profile.discipline)}
            className="w-full rounded-xl bg-accent px-4 py-2.5 text-xs font-semibold text-white active:opacity-90"
          >
            Рассчитать давление в покрышках
          </button>
          <ShareResultButton profile={profile} result={result} topMatch={top} />
          <p className="px-1 text-[10px] leading-snug text-muted">
            {STACK_TERM} и {REACH_TERM} — целевые миллиметры рамы: с ними можно искать любую
            модель в магазине, даже если ее нет в нашей базе
          </p>
        </div>
      </div>
    </section>
  );
}

export default FitResultsCard;
