import type { RiderFigure } from '../services/riderFigure';
import { SILHOUETTE_VIEW } from '../services/riderFigure';
import { SILHOUETTE_ACCENT as ACCENT } from '../services/mascotPalette';

const { groundY: GROUND_Y, center: CENTER, inseamX: INSEAM_X, heightX: HEIGHT_X } =
  SILHOUETTE_VIEW;

/** Readable pill geometry shared by every callout. */
const PILL_HEIGHT = 22;
const PILL_RADIUS = 6;
const PILL_FONT = 12;
const PILL_GAP = 4;

export interface SilhouetteDimensionsProps {
  figure: RiderFigure;
  inseamCm: number;
  heightCm: number;
  /** Arm span label of the T-pose badge (shown only while dragging). */
  armSpanCm?: number;
  /** Horizontal half-span between the outstretched fingertips (T-pose). */
  spanHalf?: number;
}

/** Crisp arrowhead path with the tip at `(x, y)` pointing along `(dx, dy)`. */
function arrow(x: number, y: number, dx: number, dy: number): string {
  const baseX = x - dx * 5;
  const baseY = y - dy * 5;
  const wingX = -dy * 2.6;
  const wingY = dx * 2.6;
  return `M ${baseX + wingX} ${baseY + wingY} L ${x} ${y} L ${baseX - wingX} ${baseY - wingY}`;
}

/** Horizontal, readable dimension pill — the drawing never rotates its text. */
function DimensionPill({
  x,
  y,
  text,
  anchor,
}: {
  x: number;
  /** Bottom edge of the pill. */
  y: number;
  text: string;
  anchor: 'start' | 'end' | 'middle';
}) {
  const width = Math.round(text.length * 6.6 + 14);
  const left = anchor === 'start' ? x : anchor === 'end' ? x - width : x - width / 2;
  return (
    <g>
      <rect
        x={left}
        y={y - PILL_HEIGHT}
        width={width}
        height={PILL_HEIGHT}
        rx={PILL_RADIUS}
        fill="var(--c-card)"
        stroke={ACCENT}
        strokeWidth="1.4"
      />
      <text
        x={left + width / 2}
        y={y - 6.5}
        textAnchor="middle"
        fontSize={PILL_FONT}
        fontWeight="700"
        fill={ACCENT}
      >
        {text}
      </text>
    </g>
  );
}

/**
 * Dimension callouts of the cyclist pictogram.
 *
 * Both callouts are crisp horizontal pills on arrowed axes — no tiny rotated
 * text: the **left** dashed inseam axis drops from the crotch to the ground, the
 * **right** solid height axis drops from the crown to the ground. While «Размах
 * рук» is dragged, a dashed span arrow runs fingertip-to-fingertip and the
 * `↔ {armSpan} см` badge sits well above the helmet.
 */
export function SilhouetteDimensions({
  figure,
  inseamCm,
  heightCm,
  armSpanCm,
  spanHalf,
}: SilhouetteDimensionsProps) {
  const { crownY, crotchY, headRadius, hipHalf, tPoseArmY } = figure;
  /** Measure line runs just below the outstretched T-pose arms. */
  const spanY = tPoseArmY + 9;

  return (
    <>
      {/* Ground reference both dimension arrows point at. */}
      <line
        x1={INSEAM_X - 3}
        y1={GROUND_Y}
        x2={HEIGHT_X + 3}
        y2={GROUND_Y}
        stroke="currentColor"
        strokeOpacity="0.25"
        strokeWidth="1.2"
        strokeLinecap="round"
      />

      {/* Inseam (LEFT, dashed): crotch → left edge, then a vertical arrow to the ground. */}
      <g stroke={ACCENT} strokeWidth="1.6" strokeLinecap="round" strokeDasharray="4 3" fill="none">
        <line x1={CENTER - hipHalf - 1} y1={crotchY} x2={INSEAM_X} y2={crotchY} />
        <line className="dim-inseam" x1={INSEAM_X} y1={crotchY} x2={INSEAM_X} y2={GROUND_Y} />
        <path d={arrow(INSEAM_X, GROUND_Y, 0, 1)} fill={ACCENT} stroke="none" />
      </g>
      <DimensionPill
        x={INSEAM_X - PILL_GAP}
        y={GROUND_Y - 6}
        text={`${inseamCm} см`}
        anchor="end"
      />

      {/* Height (RIGHT, solid): crown → right edge, then a vertical arrow to the ground. */}
      <g stroke={ACCENT} strokeWidth="1.8" strokeLinecap="round" fill="none">
        <line x1={CENTER + headRadius + 2} y1={crownY} x2={HEIGHT_X} y2={crownY} />
        <line className="dim-height" x1={HEIGHT_X} y1={crownY} x2={HEIGHT_X} y2={GROUND_Y} />
        <path d={arrow(HEIGHT_X, GROUND_Y, 0, 1)} fill={ACCENT} stroke="none" />
      </g>
      <DimensionPill
        x={HEIGHT_X + PILL_GAP}
        y={crownY + PILL_HEIGHT + 1}
        text={`${heightCm} см`}
        anchor="start"
      />

      {/* Arm span between the outstretched fingertips (T-pose only). */}
      {spanHalf !== undefined ? (
        <g stroke={ACCENT} strokeWidth="1.4" strokeLinecap="round" strokeDasharray="4 3" fill="none">
          <line
            x1={CENTER - spanHalf}
            y1={spanY}
            x2={CENTER + spanHalf}
            y2={spanY}
          />
          <path d={arrow(CENTER - spanHalf, spanY, -1, 0)} fill={ACCENT} stroke="none" />
          <path d={arrow(CENTER + spanHalf, spanY, 1, 0)} fill={ACCENT} stroke="none" />
        </g>
      ) : null}

      {/* `↔ {armSpan} см` badge centered well above the helmet. */}
      {spanHalf !== undefined && armSpanCm !== undefined ? (
        <DimensionPill x={CENTER} y={6 + PILL_HEIGHT} text={`↔ ${armSpanCm} см`} anchor="middle" />
      ) : null}
    </>
  );
}

export default SilhouetteDimensions;
