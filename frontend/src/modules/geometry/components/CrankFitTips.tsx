import type { CrankFitAdjustments } from '../math/crankFitAdjustments';
import { formatCrankMm } from '../math/crankFitAdjustments';

export interface CrankFitTipsProps {
  /** Crank compensation result; nothing renders while the crank is recommended. */
  adjustments?: CrankFitAdjustments;
}

/**
 * «Что изменится на велосипеде» card shown only when the rider overrides the
 * recommended crank length: the saddle raise / lower, the extra knee / hip
 * clearance at top dead centre and the cockpit (saddle-to-bar drop) note.
 */
export function CrankFitTips({ adjustments }: CrankFitTipsProps) {
  if (!adjustments || !adjustments.isModified) return null;

  return (
    <div
      data-testid="crank-fit-tips"
      className="space-y-1.5 rounded-xl bg-soft px-2.5 py-2 ring-1 ring-line"
    >
      <p className="text-[10px] font-bold text-ink">
        Шатуны: {formatCrankMm(adjustments.selectedCrankMm)} мм
        <span className="ml-1 font-normal text-muted">
          (рекомендация {formatCrankMm(adjustments.recommendedCrankMm)} мм)
        </span>
      </p>
      <ul className="space-y-1">
        {adjustments.tips.map((tip) => (
          <li key={tip} className="text-[10px] leading-snug text-ink">
            {tip}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default CrankFitTips;
