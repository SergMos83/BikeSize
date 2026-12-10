import { ARCHIVE_BADGE_LABEL, isArchiveFrame } from '../math/frameMarket';

/** Props for the archive badge; the frame comes from the catalog payload. */
export interface FrameMarketBadgeProps {
  isCurrentMarket?: boolean;
}

/**
 * Neutral «Архив / Вторичка» marker for archive / secondary-market frames.
 * Renders nothing for current-market frames, so it is safe to mount always.
 */
export default function FrameMarketBadge({ isCurrentMarket }: FrameMarketBadgeProps) {
  if (!isArchiveFrame({ isCurrentMarket })) return null;
  return (
    <span className="shrink-0 rounded-full bg-soft px-2 py-0.5 text-[9px] font-medium text-muted ring-1 ring-line">
      {ARCHIVE_BADGE_LABEL}
    </span>
  );
}
