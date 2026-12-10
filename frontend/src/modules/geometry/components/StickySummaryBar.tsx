import { REACH_TERM_SENTENCE, STACK_TERM_SENTENCE } from '../math/fitTerms';

export interface StickySummaryBarProps {
  sizeLabel: string;
  stackMm: number;
  reachMm: number;
  /** DOM id of the results card to smooth-scroll to. */
  targetId: string;
}

/**
 * Fixed bottom pill with the live geometry summary. A tap smooth-scrolls to the
 * results card, so the numbers are always one gesture away on a long form.
 */
export function StickySummaryBar({ sizeLabel, stackMm, reachMm, targetId }: StickySummaryBarProps) {
  const scrollToResults = () => {
    const target = document.getElementById(targetId);
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="safe-bottom pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-md px-4">
      <button
        type="button"
        onClick={scrollToResults}
        aria-label="Показать результат подбора"
        className="pointer-events-auto flex w-full items-center justify-between gap-3 rounded-full border border-accent bg-card px-4 py-2.5 text-[11px] font-semibold text-ink shadow-lg shadow-black/40 active:opacity-90"
      >
        <span className="truncate tabular-nums">
          Ростовка {sizeLabel} • {STACK_TERM_SENTENCE} {stackMm} • {REACH_TERM_SENTENCE} {reachMm}
        </span>
        <span className="shrink-0 text-accent">↑</span>
      </button>
    </div>
  );
}

export default StickySummaryBar;
