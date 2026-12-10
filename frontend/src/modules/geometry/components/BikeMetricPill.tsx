export interface BikeMetricPillProps {
  /** Anchor point in SVG pixels; the pill sits directly above it. */
  x: number;
  y: number;
  text: string;
  color?: string;
  anchor?: 'start' | 'middle' | 'end';
}

const FONT_SIZE = 9;
const CHAR_WIDTH = 5.5;
const HEIGHT = 15;
const PADDING_X = 6;

/**
 * Crisp high-contrast pill badge for the `СТЭК` / `РИЧ` callouts.
 *
 * The fill is the card token (`--c-card`) and the text/border use the contour
 * accent, so the labels stay readable in both the dark and the light theme.
 */
export function BikeMetricPill({ x, y, text, color = '#2E8BE6', anchor = 'middle' }: BikeMetricPillProps) {
  const width = text.length * CHAR_WIDTH + PADDING_X * 2;
  const left = anchor === 'start' ? x : anchor === 'end' ? x - width : x - width / 2;

  return (
    <g>
      <rect
        x={left}
        y={y - HEIGHT}
        width={width}
        height={HEIGHT}
        rx={HEIGHT / 2}
        fill="var(--c-card)"
        stroke={color}
        strokeWidth="1"
      />
      <text
        x={left + width / 2}
        y={y - 4.5}
        textAnchor="middle"
        fontSize={FONT_SIZE}
        fontWeight="700"
        fill={color}
      >
        {text}
      </text>
    </g>
  );
}

export default BikeMetricPill;
