import { buildCompareVerdict } from '../math/compareText';
import { russifyGeometryText, signedMm } from '../math/fitTerms';

export interface CompareVerdictProps {
  stackDeltaMm: number;
  reachDeltaMm: number;
  /** «Примерить на себя» verdict from `compareTwoFrames`, `null` when off. */
  riderFitVerdict: string | null;
}

/** Delta pill colour: positive deltas are blue, negative are orange. */
function deltaClass(deltaMm: number): string {
  if (deltaMm > 0) return 'bg-accent/15 text-accent';
  if (deltaMm < 0) return 'bg-orange-500/15 text-orange-500';
  return 'bg-soft text-muted';
}

/** Clean Russian delta verdict: one line per metric plus the rider-fit chip. */
export function CompareVerdict({ stackDeltaMm, reachDeltaMm, riderFitVerdict }: CompareVerdictProps) {
  const lines = buildCompareVerdict(stackDeltaMm, reachDeltaMm);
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
        <p className="rounded-xl bg-accent px-3 py-2 text-[11px] font-semibold leading-snug text-white">
          {russifyGeometryText(riderFitVerdict)}
        </p>
      ) : null}
    </div>
  );
}

export default CompareVerdict;
