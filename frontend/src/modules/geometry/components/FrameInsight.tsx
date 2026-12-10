import type { CatalogFrame } from '../types/geometry.types';
import { explainFrame } from '../math/comparator';
import { formatFrameTitle } from '../math/frameMarket';
import FrameMarketBadge from './FrameMarketBadge';

export interface FrameInsightProps {
  frame: CatalogFrame;
}

/**
 * Plain-language breakdown of bike A: the real height window from the geometry
 * engine, the stack/reach ratio verdict and the brand-grid marketing note.
 */
export function FrameInsight({ frame }: FrameInsightProps) {
  const info = explainFrame(frame);
  const claimed =
    frame.claimedMinHeightCm !== null && frame.claimedMaxHeightCm !== null
      ? `Бренд заявляет ${frame.claimedMinHeightCm}–${frame.claimedMaxHeightCm} см`
      : 'Заявленный рост производителем не указан';

  return (
    <div className="space-y-1.5 rounded-2xl bg-card p-3 ring-1 ring-line">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-semibold leading-tight text-ink">
          {formatFrameTitle(frame)}
          <span className="ml-1 font-medium text-muted">· {frame.sizeLabel}</span>
        </p>
        <FrameMarketBadge isCurrentMarket={frame.isCurrentMarket} />
      </div>
      <p className="text-sm font-black leading-tight text-ink">
        {info.realHeightRangeCm[0]}–{info.realHeightRangeCm[1]} см
        <span className="ml-1 text-[10px] font-medium text-muted">реальный рост по геометрии</span>
      </p>
      <p className="text-[10px] leading-snug text-muted">
        <span className="font-semibold text-ink">Характер посадки (STR {info.strRatio}):</span>{' '}
        {info.postureVerdict}
      </p>
      <p className="text-[10px] leading-snug text-muted">{info.marketingNote}</p>
      <p className="text-[9px] leading-snug text-muted">{claimed}</p>
    </div>
  );
}

export default FrameInsight;
