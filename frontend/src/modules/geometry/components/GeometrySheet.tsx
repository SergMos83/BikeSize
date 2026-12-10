import type { CatalogFrame } from '../types/geometry.types';
import { ETT_TERM, REACH_TERM, STACK_TERM } from '../math/fitTerms';
import CommercialSlotCta from '../../commercial/components/CommercialSlotCta';
import FrameInsight from './FrameInsight';

export interface GeometrySheetProps {
  /** Frame currently inspected; the sheet renders nothing when `null`. */
  frame: CatalogFrame | null;
  /** «Персональные советы по посадке» — empty for the plain «Подробнее» view. */
  tips: string[];
  onClose: () => void;
}

/** One metric cell of the geometry grid. */
function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-soft px-2 py-1.5 ring-1 ring-line">
      <p className="text-[9px] font-semibold uppercase tracking-wide text-muted">{label}</p>
      <p className="text-[11px] font-bold tabular-nums leading-tight text-ink">{value}</p>
    </div>
  );
}

/**
 * Geometry bottom sheet.
 *
 * Opened by `Подробнее ›` and by every «Примерить на себя» card. The personal
 * tips block is rendered at the very top (only when the rider came from the
 * diagnostics) and the commercial slot closes the sheet at the bottom, together
 * with its `erid_label`.
 */
export function GeometrySheet({ frame, tips, onClose }: GeometrySheetProps) {
  if (!frame) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-3 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Геометрия рамы"
      onClick={onClose}
    >
      <div
        className="safe-bottom no-scrollbar max-h-[88vh] w-full max-w-md space-y-2 overflow-y-auto rounded-2xl bg-app p-3 ring-1 ring-line"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
            Геометрия рамы
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="flex h-7 w-7 items-center justify-center rounded-full bg-soft text-xs font-bold text-muted ring-1 ring-line"
          >
            ✕
          </button>
        </div>

        {tips.length > 0 ? (
          <section className="space-y-1 rounded-xl bg-accent/10 p-2.5 ring-1 ring-accent">
            <p className="text-[10px] font-bold uppercase tracking-wide text-accent">
              Персональные советы по посадке
            </p>
            <ul className="space-y-1">
              {tips.map((tip) => (
                <li key={tip} className="flex gap-1.5 text-[10px] leading-snug text-ink">
                  <span className="text-accent">•</span>
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <FrameInsight frame={frame} />

        <div className="grid grid-cols-3 gap-1.5">
          <Metric label={STACK_TERM} value={`${frame.stackMm} мм`} />
          <Metric label={REACH_TERM} value={`${frame.reachMm} мм`} />
          <Metric label={ETT_TERM} value={`${frame.ettMm} мм`} />
        </div>

        <CommercialSlotCta
          brand={frame.brand}
          model={frame.model}
          size={frame.sizeLabel}
          discipline={frame.discipline}
        />
      </div>
    </div>
  );
}

export default GeometrySheet;
