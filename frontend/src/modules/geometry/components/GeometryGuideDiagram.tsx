import { useMemo, useState } from 'react';
import type { CatalogFrame } from '../types/geometry.types';
import { computeFrameNodes } from '../svg/frameNodes';
import { alignFrameNodes } from '../svg/frameAlignment';
import { buildFrameViewport } from '../svg/frameViewport';
import BikeMetricPill from './BikeMetricPill';
import TubularFramePath from './TubularFramePath';
import { buildGuideCallouts } from './geometryGuideCallouts';
import {
  GUIDE_KEYS,
  GUIDE_LABELS,
  formatGuideValue,
  normalizeGuideKey,
  toggleGuideKey,
  type GuideKey,
} from './geometryGuideMarkers';

const ACCENT = '#2E8BE6';
const MUTED = '#8A93A3';

export interface GeometryGuideDiagramProps {
  frame: CatalogFrame;
  /** Active callout — accepts `stack_mm` or the `stackMm` table field key. */
  highlightedKey?: string | null;
  onHighlightChange?: (key: GuideKey | null) => void;
}

/**
 * Interactive geometry reference diagram (GeometryGeeks-style callouts).
 * Mounted between the summary block and the parameter table of the detail card.
 * Every measurement is a faint callout; the active one (tapped chip or table
 * row) turns accent blue and gets a value pill. The contour is the real
 * `computeFrameNodes` frame, so the dimensions fit this catalogue bike.
 */
export function GeometryGuideDiagram({
  frame,
  highlightedKey,
  onHighlightChange,
}: GeometryGuideDiagramProps) {
  const [open, setOpen] = useState(true);
  const [localKey, setLocalKey] = useState<GuideKey | null>(null);
  /** A provided `highlightedKey` (even `null`) makes the component controlled. */
  const active = highlightedKey !== undefined ? normalizeGuideKey(highlightedKey) : localKey;
  const { nodes, viewport, callouts } = useMemo(() => {
    const solved = alignFrameNodes(computeFrameNodes(frame), 'ground');
    const vp = buildFrameViewport([solved], { maxWidth: 360, maxHeight: 200, padding: 12, topPadding: 16 });
    return { nodes: solved, viewport: vp, callouts: buildGuideCallouts(frame, solved, vp.project) };
  }, [frame]);

  const select = (key: GuideKey) => {
    const next = toggleGuideKey(active, key);
    setLocalKey(next);
    onHighlightChange?.(next);
  };

  const p = viewport.project;
  const rear = p(nodes.rearAxle);
  const front = p(nodes.frontAxle);
  const bb = p(nodes.bb);
  const ground = p({ x: 0, y: nodes.groundY });
  const scale = Math.abs(p({ x: 1000, y: 0 }).x - p({ x: 0, y: 0 }).x) / 1000;
  const radius = nodes.wheelRadiusMm * scale;
  const leftEdge = p({ x: nodes.frontAxle.x - nodes.wheelRadiusMm, y: nodes.groundY }).x;
  const rightEdge = p({ x: nodes.rearAxle.x + nodes.wheelRadiusMm, y: nodes.groundY }).x;
  const activeCallout = callouts.find((callout) => callout.key === active) ?? null;


  return (
    <section className="space-y-2 rounded-2xl bg-card p-3 ring-1 ring-line" data-geometry-guide>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Схема геометрии</p>
        <button
          type="button"
          aria-expanded={open}
          data-guide-toggle
          onClick={() => setOpen((value) => !value)}
          className="rounded-full bg-soft px-2.5 py-1 text-[10px] font-bold text-ink ring-1 ring-line"
        >
          {open ? 'Свернуть' : 'Показать'}
        </button>
      </div>

      {open ? (
        <>
          <svg
            viewBox={`0 0 ${viewport.width} ${viewport.height}`}
            className="h-auto w-full select-none"
            role="img"
            data-guide-svg
            aria-label={`Схема геометрии: ${frame.brand} ${frame.model} ${frame.sizeLabel}`}
          >
            <line
              x1={leftEdge}
              y1={ground.y}
              x2={rightEdge}
              y2={ground.y}
              stroke="currentColor"
              strokeOpacity={0.25}
              strokeWidth={1.1}
              strokeDasharray="6 4"
            />
            <g fill="none" stroke="#94A3B8" strokeOpacity={0.45} strokeDasharray="4 4" strokeWidth={1.1}>
              <circle cx={rear.x} cy={rear.y} r={radius} />
              <circle cx={front.x} cy={front.y} r={radius} />
            </g>
            <TubularFramePath nodes={nodes} project={p} color="#6B7684" />

            {callouts.map((callout) => {
              const isActive = callout.key === active;
              return (
                <g
                  key={callout.key}
                  data-guide-key={callout.key}
                  data-guide-active={isActive ? 'true' : 'false'}
                  fill="none"
                  stroke={isActive ? ACCENT : MUTED}
                  strokeOpacity={isActive ? 1 : 0.4}
                  strokeWidth={isActive ? 2 : 1}
                  strokeDasharray={isActive ? '5 3' : '3 4'}
                  strokeLinecap="round"
                >
                  {callout.arcPath ? (
                    <path d={callout.arcPath} />
                  ) : (
                    <line x1={callout.a.x} y1={callout.a.y} x2={callout.b.x} y2={callout.b.y} />
                  )}
                </g>
              );
            })}

            <circle cx={bb.x} cy={bb.y} r={3.2} fill="#111418" />
            {activeCallout ? (
              <BikeMetricPill
                x={activeCallout.at.x}
                y={activeCallout.at.y}
                color={ACCENT}
                text={`${activeCallout.label} ${formatGuideValue(activeCallout.key, activeCallout.value)}`}
              />
            ) : null}
          </svg>

          <div className="flex flex-wrap gap-1">
            {GUIDE_KEYS.map((key) => {
              const pressed = key === active;
              return (
                <button
                  key={key}
                  type="button"
                  data-guide-chip={key}
                  aria-pressed={pressed}
                  onClick={() => select(key)}
                  className={`rounded-full px-2 py-1 text-[9px] font-semibold transition ${
                    pressed
                      ? 'bg-accent/15 text-accent ring-1 ring-accent'
                      : 'bg-soft text-muted ring-1 ring-line active:text-ink'
                  }`}
                >
                  {GUIDE_LABELS[key]}
                </button>
              );
            })}
          </div>
        </>
      ) : null}
    </section>
  );
}

export default GeometryGuideDiagram;
