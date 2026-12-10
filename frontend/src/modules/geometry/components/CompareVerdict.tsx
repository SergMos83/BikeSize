import { buildCompareVerdict } from '../math/compareText';
import { russifyGeometryText, signedMm } from '../math/fitTerms';

export interface CompareVerdictProps {
  stackDeltaMm: number;
  reachDeltaMm: number;
  /** «Примерить на себя» verdict from `compareTwoFrames`, `null` when off. */
  riderFitVerdict: string | null;
  /** Which contour is closer to the rider targets. */
  betterFrame: 'a' | 'b' | 'tie';
  /** Opens the geometry bottom sheet of the better bike with personal tips. */
  onOpenBetter: () => void;
}

/** Delta pill colour: positive deltas are blue, negative are orange. */
function deltaClass(deltaMm: number): string {
  if (deltaMm > 0) return 'bg-accent/15 text-accent';
  if (deltaMm < 0) return 'bg-orange-500/15 text-orange-500';
  return 'bg-soft text-muted';
}

/** Accent of the winning contour (`#2E8BE6` blue / `#F97316` orange). */
const WINNER_ACCENT: Record<'a' | 'b', string> = { a: '#2E8BE6', b: '#F97316' };

/**
 * Clean Russian delta verdict: one line per metric plus the rider-fit verdict.
 *
 * The «Вам лучше подойдёт…» banner is an informational card (tinted background +
 * coloured border, never a solid button) and clicking it opens the geometry
 * bottom sheet of the winning bike with the personal fit tips.
 */
export function CompareVerdict({
  stackDeltaMm,
  reachDeltaMm,
  riderFitVerdict,
  betterFrame,
  onOpenBetter,
}: CompareVerdictProps) {
  const lines = buildCompareVerdict(stackDeltaMm, reachDeltaMm);
  const accent = betterFrame === 'tie' ? undefined : WINNER_ACCENT[betterFrame];

  return (
    <div className="space-y-2 rounded-2xl bg-card p-3 ring-1 ring-line">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">
        Байк Б относительно байка А
      </p>
      <ul className="space-y-2">
        {lines.map((line) => (
          <li key={line.key} className="flex items-start justify-between gap-2">
            <span className="text-[11px] leading-snug text-ink">{line.text}</span>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${deltaClass(
                line.deltaMm,
              )}`}
            >
              {signedMm(line.deltaMm)}
            </span>
          </li>
        ))}
      </ul>

      {riderFitVerdict ? (
        <button
          type="button"
          onClick={onOpenBetter}
          disabled={!accent}
          style={
            accent
              ? { borderColor: accent, backgroundColor: `${accent}1A` }
              : { borderColor: 'var(--c-border)', backgroundColor: 'var(--c-soft)' }
          }
          className="w-full space-y-1 rounded-xl border px-3 py-2 text-left active:opacity-80 disabled:active:opacity-100"
        >
          <span
            className="block text-[9px] font-bold uppercase tracking-wide"
            style={{ color: accent ?? 'var(--c-muted)' }}
          >
            {accent ? 'Вам лучше подойдёт' : 'Вердикт подбора'}
          </span>
          <span className="block text-[11px] font-semibold leading-snug text-ink">
            {russifyGeometryText(riderFitVerdict)}
          </span>
          {accent ? (
            <span className="block text-[9px] text-muted">
              Нажмите, чтобы открыть геометрию и персональные советы ›
            </span>
          ) : null}
        </button>
      ) : null}
    </div>
  );
}

export default CompareVerdict;

