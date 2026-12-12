import { useEffect, useState } from 'react';
import type { CatalogFrame } from '../types/geometry.types';
import CommercialSlotCta from '../../commercial/components/CommercialSlotCta';
import FrameInsight from './FrameInsight';
import GeometryComparisonTable from './GeometryComparisonTable';
import GeometryGuideDiagram from './GeometryGuideDiagram';
import {
  guideFieldOfKey,
  guideKeyOfField,
  type GuideKey,
} from './geometryGuideMarkers';

export interface GeometrySheetProps {
  /** Frame currently inspected; the sheet renders nothing when `null`. */
  frame: CatalogFrame | null;
  /** «Персональные советы по посадке» — empty for the plain «Подробнее» view. */
  tips: string[];
  onClose: () => void;
}

/**
 * Geometry bottom sheet.
 *
 * Opened by `Подробнее ›` and by every «Примерить на себя» card. The personal
 * tips block is rendered at the very top (only when the rider came from the
 * diagnostics), then the interactive reference diagram (chips ↔ table rows
 * highlight the same callout) and the full parameter table. The commercial slot
 * closes the sheet at the bottom, together with its `erid_label`.
 */
export function GeometrySheet({ frame, tips, onClose }: GeometrySheetProps) {
  const [guideKey, setGuideKey] = useState<GuideKey | null>(null);

  useEffect(() => {
    setGuideKey(null);
  }, [frame?.id]);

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

        <GeometryGuideDiagram
          frame={frame}
          highlightedKey={guideKey}
          onHighlightChange={setGuideKey}
        />

        <GeometryComparisonTable
          frames={[{ frame, accent: 'blue' }]}
          selectedKey={guideFieldOfKey(guideKey)}
          onSelectRow={(fieldKey) => {
            const next = guideKeyOfField(fieldKey);
            setGuideKey((current) => (current === next ? null : next));
          }}
        />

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
