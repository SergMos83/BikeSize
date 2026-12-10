import type { DiagnosticItem } from '../services/diagnostics';

export interface FitDiagnosticsProps {
  items: DiagnosticItem[];
  /** Opens the geometry bottom sheet with the personal tips of this bike. */
  onOpen: (frameId: string) => void;
}

/** Slot colours: blue `#2E8BE6` for slot 1, orange `#F97316` for slot 2. */
const ACCENTS: Record<DiagnosticItem['accent'], { color: string; tint: string }> = {
  blue: { color: '#2E8BE6', tint: 'rgba(46, 139, 230, 0.10)' },
  orange: { color: '#F97316', tint: 'rgba(249, 115, 22, 0.10)' },
};

/**
 * «Примерить на себя»: diagnostics of the checked bikes only.
 *
 * Every card is clickable (`›`) and opens the geometry bottom sheet with the
 * highlighted «Персональные советы по посадке» block on top. Border and title
 * strictly follow the slot colour — blue for slot 1, orange for slot 2.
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
          {items.map((item) => {
            const accent = ACCENTS[item.accent];
            return (
              <li key={item.frameId}>
                <button
                  type="button"
                  onClick={() => onOpen(item.frameId)}
                  style={{ borderColor: accent.color, backgroundColor: accent.tint }}
                  className="flex w-full items-start justify-between gap-2 rounded-xl border px-3 py-2 text-left active:opacity-80"
                >
                  <span className="min-w-0 space-y-0.5">
                    <span
                      className="block truncate text-[11px] font-bold"
                      style={{ color: accent.color }}
                    >
                      {item.title}
                    </span>
                    <span className="block text-[10px] font-medium tabular-nums text-ink/90">
                      {item.headline}
                    </span>
                    <span className="block text-[9px] leading-snug text-muted">{item.detail}</span>
                  </span>
                  <span className="shrink-0 pt-0.5 text-sm" style={{ color: accent.color }}>
                    ›
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default FitDiagnostics;

