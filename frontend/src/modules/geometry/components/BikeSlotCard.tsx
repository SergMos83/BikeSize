import type { CatalogFrame, FrameFamily } from '../types/geometry.types';
import { ETT_TERM, REACH_TERM, STACK_TERM } from '../math/fitTerms';
import FrameMarketBadge from './FrameMarketBadge';
import FrameSizeStepper from './FrameSizeStepper';
import { familyLabel, sizeIndex } from '../services/frameIndex';

export interface BikeSlotCardProps {
  accent: 'blue' | 'orange';
  family: FrameFamily | null;
  frame: CatalogFrame | null;
  /** Slot that the cascading search card edits right now. */
  isActive: boolean;
  /** Checkbox state: contour on the overlay + fit diagnostics. */
  isChecked: boolean;
  onActivate: () => void;
  onToggleCheck: () => void;
  onStepSize: (delta: number) => void;
  onOpenDetails: () => void;
}

/**
 * One bike slot card (blue top / orange bottom) — no «Байк А / Байк Б» headers.
 *
 * Tapping the card body makes it the slot the search card edits, the checkbox
 * toggles the contour on the overlay and the diagnostics, `Подробнее ›` opens the
 * geometry bottom sheet and the wide stepper walks the size ladder.
 */
export function BikeSlotCard({
  accent,
  family,
  frame,
  isActive,
  isChecked,
  onActivate,
  onToggleCheck,
  onStepSize,
  onOpenDetails,
}: BikeSlotCardProps) {
  const isOrange = accent === 'orange';
  const topBorder = isOrange ? 'border-t-orange-500' : 'border-t-accent';
  const ring = isActive
    ? isOrange
      ? 'ring-1 ring-orange-500'
      : 'ring-1 ring-accent'
    : 'ring-1 ring-line';
  const dot = isOrange ? 'bg-orange-500' : 'bg-accent';
  const index = sizeIndex(family, frame?.id);
  const count = family?.sizes.length ?? 0;

  return (
    <section className={`space-y-2 rounded-2xl border-t-2 bg-card p-3 ${topBorder} ${ring}`}>
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          onClick={onActivate}
          aria-pressed={isActive}
          className="min-w-0 flex-1 text-left"
        >
          <span className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-wide text-muted">
            <span className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />
            {isActive ? 'Поиск в этом слоте' : 'Нажмите, чтобы искать здесь'}
          </span>
          <span className="mt-0.5 block truncate text-[12px] font-bold leading-tight text-ink">
            {family ? familyLabel(family) : 'Слот свободен'}
          </span>
          {frame ? (
            <span className="block text-[10px] tabular-nums leading-snug text-muted">
              {STACK_TERM} {frame.stackMm} · {REACH_TERM} {frame.reachMm} · {ETT_TERM}{' '}
              {frame.ettMm} мм
            </span>
          ) : (
            <span className="block text-[10px] leading-snug text-muted">
              Выберите модель в поиске выше
            </span>
          )}
        </button>

        <label className="flex shrink-0 items-center gap-1 rounded-lg bg-soft px-2 py-1 ring-1 ring-line">
          <input
            type="checkbox"
            checked={isChecked}
            onChange={onToggleCheck}
            aria-label="Показать контур на схеме"
            className="h-3.5 w-3.5 rounded border-line accent-[#2E8BE6]"
          />
          <span className="text-[9px] font-semibold text-muted">контур</span>
        </label>
      </div>

      <FrameSizeStepper
        label={frame ? frame.sizeLabel : '—'}
        index={index}
        count={count}
        accent={accent}
        onStep={onStepSize}
      />

      <div className="flex items-center justify-between gap-2">
        <FrameMarketBadge isCurrentMarket={frame?.isCurrentMarket} />
        <button
          type="button"
          onClick={onOpenDetails}
          disabled={!frame}
          className="shrink-0 text-[11px] font-semibold text-accent disabled:opacity-40"
        >
          Подробнее ›
        </button>
      </div>
    </section>
  );
}

export default BikeSlotCard;
