import type { DreamBenchmark } from '../types/geometry.types';
import { useTelegram } from '../../../shared/telegram/useTelegram';
import { FRAME_FEEDBACK_BOT_URL } from '../../../shared/config/appConfig';
import { REACH_TERM, STACK_TERM } from '../math/fitTerms';

export interface DreamBikeBlockProps {
  dreamBike: DreamBenchmark | null;
}

/**
 * Dream Bike pairing — text and a deep link only.
 * UI v2 dropped server-side PNG generation: nothing is rendered on the backend,
 * the closest premium benchmark is shown next to the live matches instead.
 */
export function DreamBikeBlock({ dreamBike }: DreamBikeBlockProps) {
  const { openTelegramUrl } = useTelegram();
  if (!dreamBike) return null;

  return (
    <div className="space-y-1 rounded-xl bg-soft p-3 ring-1 ring-line">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Байк мечты</p>
      <p className="text-xs font-semibold leading-tight text-ink">
        {dreamBike.brand} {dreamBike.model}
        <span className="ml-1 text-[10px] font-medium text-muted">({dreamBike.sizeLabel})</span>
      </p>
      <p className="text-[10px] leading-snug text-muted">
        Та же геометрия: {STACK_TERM} {dreamBike.stackMm} мм · {REACH_TERM} {dreamBike.reachMm} мм ·{' '}
        {dreamBike.priceTier}
      </p>
      <button
        type="button"
        onClick={() => openTelegramUrl(FRAME_FEEDBACK_BOT_URL)}
        className="text-[11px] font-semibold text-accent"
      >
        Обсудить в чате →
      </button>
    </div>
  );
}

export default DreamBikeBlock;
