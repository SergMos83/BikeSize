import type { MatchedBike } from '../types/geometry.types';
import { REACH_TERM, STACK_TERM, signedMm } from '../math/fitTerms';

export interface MatchListProps {
  matches: MatchedBike[];
  isLoading: boolean;
  /** Row tap → «База и сравнение» with this bike preselected in the blue slot. */
  onSelect: (bike: MatchedBike) => void;
  /** `💸` button; rendered only while `CommercialSlotConfig.is_active` is true. */
  onCpa?: (bike: MatchedBike) => void;
  /** 10px muted caption under the rows (advertising marker). */
  caption?: string;
}

/** The results card always shows the three closest models. */
export const TOP_MATCHES = 3;

/**
 * Top-3 matching bikes (current discipline, `is_current_market=true`).
 *
 * The row body switches to the catalog tab with this bike preselected, the
 * separate `💸` icon-button opens the market search through `/api/v1/go`, and the
 * `erid` caption sits directly under the rows.
 */
export function MatchList({ matches, isLoading, onSelect, onCpa, caption }: MatchListProps) {
  const top = matches.slice(0, TOP_MATCHES);

  if (isLoading) {
    return <p className="text-[11px] text-muted">Подбираем рамы…</p>;
  }

  if (top.length === 0) {
    return (
      <p className="rounded-xl bg-soft px-3 py-2 text-[11px] leading-snug text-muted ring-1 ring-line">
        В базе пока нет точных совпадений под ваши параметры — используйте {STACK_TERM} и{' '}
        {REACH_TERM} выше как ориентир для поиска рамы
      </p>
    );
  }

  return (
    <div className="space-y-1.5">
      <ul className="space-y-1.5">
        {top.map((bike) => (
          <li key={bike.id} className="flex items-stretch gap-1">
            <button
              type="button"
              onClick={() => onSelect(bike)}
              className="min-w-0 flex-1 rounded-xl bg-soft px-3 py-2 text-left ring-1 ring-line active:opacity-80"
            >
              <span className="flex items-start justify-between gap-2">
                <span className="min-w-0">
                  <span className="block truncate text-[11px] font-semibold leading-tight text-ink">
                    {bike.brand} {bike.model}
                  </span>
                  <span className="block text-[10px] tabular-nums leading-snug text-muted">
                    {STACK_TERM} {bike.stackMm} мм ({signedMm(bike.stackDiffMm)}) · {REACH_TERM}{' '}
                    {bike.reachMm} мм ({signedMm(bike.reachDiffMm)})
                  </span>
                </span>
                <span className="shrink-0 rounded-full bg-card px-2 py-0.5 text-[10px] font-bold text-ink ring-1 ring-line">
                  {bike.sizeLabel}
                </span>
              </span>
              {bike.badges.length > 0 ? (
                <span className="mt-1 flex flex-wrap gap-1">
                  {bike.badges.map((badge) => (
                    <span
                      key={badge}
                      className="rounded-full bg-card px-1.5 py-0.5 text-[9px] font-medium text-muted ring-1 ring-line"
                    >
                      {badge}
                    </span>
                  ))}
                </span>
              ) : null}
            </button>

            {onCpa ? (
              <button
                type="button"
                onClick={() => onCpa(bike)}
                aria-label={`Найти ${bike.brand} ${bike.model} в продаже`}
                className="flex w-10 shrink-0 items-center justify-center rounded-xl bg-soft text-base ring-1 ring-line active:opacity-70"
              >
                💸
              </button>
            ) : null}
          </li>
        ))}
      </ul>

      {caption ? (
        <p className="px-1 text-[10px] leading-snug text-muted">{caption}</p>
      ) : null}
    </div>
  );
}

export default MatchList;
