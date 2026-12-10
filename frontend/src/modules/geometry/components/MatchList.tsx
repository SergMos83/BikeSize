import type { MatchedBike } from '../types/geometry.types';
import { ETT_TERM, REACH_TERM, STACK_TERM, signedMm } from '../math/fitTerms';

export interface MatchListProps {
  matches: MatchedBike[];
  isLoading: boolean;
}

/** One matched frame: name, fit score, deltas and expert badges. */
function MatchCard({ bike }: { bike: MatchedBike }) {
  return (
    <li className="space-y-1 rounded-xl bg-soft px-3 py-2 ring-1 ring-line">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-semibold leading-tight text-ink">
          {bike.brand} {bike.model}
          <span className="ml-1 text-[10px] font-medium text-muted">({bike.sizeLabel})</span>
        </p>
        <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold text-white">
          {bike.fitScore}%
        </span>
      </div>
      <p className="text-[10px] tabular-nums text-muted">
        {STACK_TERM} {bike.stackMm} мм ({signedMm(bike.stackDiffMm)}) · {REACH_TERM}{' '}
        {bike.reachMm} мм ({signedMm(bike.reachDiffMm)})
      </p>
      <p className="text-[10px] tabular-nums text-muted">
        {ETT_TERM} {bike.ettMm} мм
      </p>
      {bike.badges.length > 0 ? (
        <div className="flex flex-wrap gap-1 pt-0.5">
          {bike.badges.map((badge) => (
            <span
              key={badge}
              className="rounded-full bg-card px-2 py-0.5 text-[9px] font-medium text-ink ring-1 ring-line"
            >
              {badge}
            </span>
          ))}
        </div>
      ) : null}
    </li>
  );
}

/** Live matches from the matching engine, with a calm empty state. */
export function MatchList({ matches, isLoading }: MatchListProps) {
  return (
    <div className="space-y-2">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">
        Подходящие модели из базы
      </p>
      {isLoading ? (
        <p className="text-[11px] text-muted">Подбираем рамы…</p>
      ) : matches.length === 0 ? (
        <p className="rounded-xl bg-soft px-3 py-2 text-[11px] leading-snug text-muted ring-1 ring-line">
          В базе пока нет точных совпадений под ваши параметры — используйте {STACK_TERM} и{' '}
          {REACH_TERM} выше как ориентир для поиска рамы
        </p>
      ) : (
        <ul className="space-y-2">
          {matches.map((bike) => (
            <MatchCard key={bike.id} bike={bike} />
          ))}
        </ul>
      )}
    </div>
  );
}

export default MatchList;
