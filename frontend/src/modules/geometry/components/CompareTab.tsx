import { useState } from 'react';
import type { CatalogFrame } from '../types/geometry.types';
import type { FitResult } from '../math/calculator';
import { compareTwoFrames } from '../math/comparator';
import { formatFrameTitle } from '../math/frameMarket';
import useFrameCatalog from '../hooks/useFrameCatalog';
import { useTelegram } from '../../../shared/telegram/useTelegram';
import BikeSvgVisualizer from './BikeSvgVisualizer';
import CompareVerdict from './CompareVerdict';
import FrameInsight from './FrameInsight';
import FrameMarketBadge from './FrameMarketBadge';
import FrameSearchSelect from './FrameSearchSelect';

export interface CompareTabProps {
  riderResult: FitResult;
}

/** Saddle height derived from stack when no rider profile is applied. */
const saddleFor = (frame: CatalogFrame) => Math.round(frame.stackMm * 1.25);

/**
 * «Сравнение рам»: two searchable selectors, the overlaid blue / orange
 * blueprint aligned at the bottom bracket, the clean delta verdict and the
 * «Примерить на себя» toggle that pulls the saved Body Fit targets.
 */
export function CompareTab({ riderResult }: CompareTabProps) {
  const { frames, isLoading, error } = useFrameCatalog();
  const { hapticSelection } = useTelegram();
  const [frameAId, setFrameAId] = useState('');
  const [frameBId, setFrameBId] = useState('');
  const [applyRider, setApplyRider] = useState(false);

  const frameA = frames.find((frame) => frame.id === frameAId) ?? frames[0];
  const frameB = frames.find((frame) => frame.id === frameBId) ?? frames[1] ?? frames[0];
  const comparison =
    frameA && frameB
      ? compareTwoFrames(frameA, frameB, applyRider ? riderResult : undefined)
      : null;

  return (
    <section className="space-y-3">
      <p className="px-1 text-[11px] leading-snug text-muted">
        Выберите две рамы: покажем наложение контуров по кареточному узлу и разницу в миллиметрах
      </p>

      {isLoading ? <p className="px-1 text-[11px] text-muted">Загрузка каталога…</p> : null}
      {error ? <p className="px-1 text-[11px] font-medium text-rose-500">{error}</p> : null}
      {!isLoading && !error && frames.length === 0 ? (
        <p className="px-1 text-[11px] text-muted">В каталоге пока нет рам.</p>
      ) : null}

      {frameA ? (
        <FrameSearchSelect
          label="Байк А"
          accent="blue"
          frames={frames}
          value={frameA.id}
          onChange={setFrameAId}
        />
      ) : null}
      {frameB ? (
        <FrameSearchSelect
          label="Байк Б"
          accent="orange"
          frames={frames}
          value={frameB.id}
          onChange={setFrameBId}
        />
      ) : null}

      {frameA ? <FrameInsight frame={frameA} /> : null}

      {frameA && frameB && comparison ? (
        <>
          <div className="grid gap-1.5">
            {[
              { frame: frameA, tone: 'bg-accent', tag: 'А' },
              { frame: frameB, tone: 'bg-orange-500', tag: 'Б' },
            ].map(({ frame, tone, tag }) => (
              <div
                key={`${tag}-${frame.id}`}
                className="flex items-center justify-between gap-2 rounded-xl bg-soft px-3 py-1.5"
              >
                <span className="flex min-w-0 items-center gap-1.5 text-[10px] font-semibold text-ink">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${tone}`} />
                  <span className="truncate">
                    {tag} · {formatFrameTitle(frame)} · {frame.sizeLabel}
                  </span>
                </span>
                <FrameMarketBadge isCurrentMarket={frame.isCurrentMarket} />
              </div>
            ))}
          </div>

          <button
            type="button"
            aria-pressed={applyRider}
            onClick={() => {
              hapticSelection();
              setApplyRider((prev) => !prev);
            }}
            className={`w-full rounded-xl px-3 py-2 text-[11px] font-bold ring-1 transition ${
              applyRider ? 'bg-accent text-white ring-accent' : 'bg-card text-ink ring-line'
            }`}
          >
            Примерить на себя
          </button>

          <div className="rounded-2xl bg-card p-2 ring-1 ring-line">
            <BikeSvgVisualizer
              stackMm={frameA.stackMm}
              reachMm={frameA.reachMm}
              saddleHeightMm={saddleFor(frameA)}
              crankLengthMm={172.5}
              discipline={frameA.discipline}
              secondaryFrame={{
                stackMm: frameB.stackMm,
                reachMm: frameB.reachMm,
                label: formatFrameTitle(frameB),
              }}
            />
          </div>

          <CompareVerdict
            stackDeltaMm={comparison.stackDeltaMm}
            reachDeltaMm={comparison.reachDeltaMm}
            riderFitVerdict={comparison.riderFitVerdict}
          />
        </>
      ) : null}
    </section>
  );
}

export default CompareTab;
