import type { DiagnosticItem } from '../services/diagnostics';

export interface FitDiagnosticsProps {
  items: DiagnosticItem[];
  /** Opens the geometry bottom sheet with the personal tips of this bike. */
  onOpen: (frameId: string) => void;
}

/**
 * «Примерить на себя»: diagnostics of the checked bikes only.
 *
 * Every card is clickable (`›`) and opens the geometry bottom sheet with the
 * highlighted «Персональные советы по посадке» block on top.
 */
export function FitDiagnostics({ items, onOpen }: FitDiagnosticsProps) {
  return (
    <section className="space-y-2 rounded-2xl bg-card p-3 ring-1 ring-line">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">
          Примерить на себя
        </p>
        <p className="text-[9px] text-muted">по вашим меркам</p>
      </div>

      {items.length === 0 ? (
        <p className="rounded-xl bg-soft px-3 py-2 text-[11px] leading-snug text-muted ring-1 ring-line">
          Поставьте галочку «контур» у байка — сравню его геометрию с вашими целевыми СТЭК и РИЧ
        </p>
      ) : (
        <ul className="space-y-1.5">
          {items.map((item) => (
            <li key={item.frameId}>
              <button
                type="button"
                onClick={() => onOpen(item.frameId)}
                className={`flex w-full items-start justify-between gap-2 rounded-xl bg-soft px-3 py-2 text-left ring-1 ring-line active:opacity-80 ${
                  item.tone === 'good' ? 'border-l-2 border-emerald-500' : 'border-l-2 border-amber-500'
                }`}
              >
                <span className="min-w-0 space-y-0.5">
                  <span className="block truncate text-[11px] font-semibold text-ink">
                    {item.title}
                  </span>
                  <span className="block text-[10px] font-medium tabular-nums text-ink/90">
                    {item.headline}
                  </span>
                  <span className="block text-[9px] leading-snug text-muted">{item.detail}</span>
                </span>
                <span className="shrink-0 pt-0.5 text-sm text-muted">›</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default FitDiagnostics;
