export interface RiderSilhouetteProps {
  heightCm: number;
  /** Effective inseam (already resolves the 46% estimate in the parent). */
  inseamCm: number;
  /** Pro mode only: drives the horizontal T-pose span. */
  armSpanCm?: number;
  /** Pro mode restarts the arm animation on every value change. */
  isPro?: boolean;
}

const VB_W = 130;
const TOP = 14;
const BOTTOM = 216;
const CENTER = 66;
const SPAN = BOTTOM - TOP;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * Interactive human silhouette of the body-measurement card.
 *
 * The leg length follows the inseam (hip level line moves with it), the height
 * line is drawn on the left, and in Pro mode the T-pose arms stretch
 * horizontally whenever «Размах рук» changes.
 */
export function RiderSilhouette({ heightCm, inseamCm, armSpanCm, isPro = false }: RiderSilhouetteProps) {
  const legRatio = clamp(inseamCm / Math.max(heightCm, 1), 0.32, 0.62);
  const hipY = BOTTOM - legRatio * SPAN;
  const torsoHeight = Math.max(hipY - TOP, 40);
  const shoulderY = hipY - torsoHeight * 0.62;
  const headRadius = 9;
  const headY = shoulderY - headRadius - 5;
  const armRatio = clamp((armSpanCm ?? heightCm) / Math.max(heightCm, 1), 0.85, 1.15);
  const armHalf = 42 * armRatio;

  const shoulderL = { x: CENTER - 12, y: shoulderY };
  const shoulderR = { x: CENTER + 12, y: shoulderY };
  const hipL = { x: CENTER - 9, y: hipY };
  const hipR = { x: CENTER + 9, y: hipY };
  const footY = BOTTOM - 2;

  return (
    <svg
      viewBox={`0 0 ${VB_W} ${BOTTOM + 6}`}
      className="h-[236px] w-full text-ink"
      role="img"
      aria-label={`Силуэт райдера: рост ${heightCm} см, инсим ${inseamCm} см`}
    >
      {/* Height reference line (left). */}
      <g stroke="#2e8be6" strokeWidth="1.6" strokeLinecap="round">
        <line x1="8" y1={TOP} x2="8" y2={BOTTOM} />
        <line x1="4" y1={TOP} x2="12" y2={TOP} />
        <line x1="4" y1={BOTTOM} x2="12" y2={BOTTOM} />
      </g>
      <text
        x="5"
        y={(TOP + BOTTOM) / 2}
        fill="currentColor"
        fillOpacity="0.6"
        fontSize="7"
        textAnchor="middle"
        transform={`rotate(-90 5 ${(TOP + BOTTOM) / 2})`}
      >
        {heightCm} см
      </text>

      {/* Inseam reference line (right) — starts exactly at the hip level. */}
      <g stroke="#2e8be6" strokeOpacity="0.75" strokeWidth="1.4" strokeLinecap="round" strokeDasharray="3 3">
        <line x1={VB_W - 8} y1={hipY} x2={VB_W - 8} y2={BOTTOM} />
        <line x1={VB_W - 12} y1={hipY} x2={hipL.x} y2={hipY} />
      </g>
      <text
        x={VB_W - 2}
        y={(hipY + BOTTOM) / 2}
        fill="currentColor"
        fillOpacity="0.55"
        fontSize="7"
        textAnchor="middle"
        transform={`rotate(-90 ${VB_W - 2} ${(hipY + BOTTOM) / 2})`}
      >
        {inseamCm} см
      </text>

      {/* Torso + head + legs. */}
      <circle cx={CENTER} cy={headY} r={headRadius} fill="none" stroke="currentColor" strokeOpacity="0.8" strokeWidth="2" />
      <line x1={CENTER} y1={headY + headRadius} x2={CENTER} y2={shoulderY} stroke="currentColor" strokeOpacity="0.55" strokeWidth="3" />
      <path
        d={`M ${shoulderL.x} ${shoulderL.y} L ${shoulderR.x} ${shoulderR.y} L ${hipR.x} ${hipR.y} L ${hipL.x} ${hipL.y} Z`}
        fill="var(--c-soft)"
        stroke="currentColor"
        strokeOpacity="0.75"
        strokeWidth="1.6"
      />
      <g stroke="currentColor" strokeOpacity="0.75" strokeWidth="3" strokeLinecap="round">
        <line x1={hipL.x} y1={hipL.y} x2={CENTER - 11} y2={footY} />
        <line x1={hipR.x} y1={hipR.y} x2={CENTER + 11} y2={footY} />
        <line x1={CENTER - 16} y1={footY} x2={CENTER - 6} y2={footY} />
        <line x1={CENTER + 6} y1={footY} x2={CENTER + 16} y2={footY} />
      </g>

      {/* Arms: horizontal T-pose, re-mounted per arm span change to animate. */}
      <g
        key={`arms-${armSpanCm ?? heightCm}`}
        className={isPro ? 'arm-pulse' : undefined}
        stroke="#2e8be6"
        strokeWidth="2.6"
        strokeLinecap="round"
      >
        <line x1={shoulderL.x} y1={shoulderL.y} x2={CENTER - armHalf} y2={shoulderY} />
        <line x1={shoulderR.x} y1={shoulderR.y} x2={CENTER + armHalf} y2={shoulderY} />
        <circle cx={CENTER - armHalf} cy={shoulderY} r="2.6" fill="#2e8be6" stroke="none" />
        <circle cx={CENTER + armHalf} cy={shoulderY} r="2.6" fill="#2e8be6" stroke="none" />
      </g>
    </svg>
  );
}

export default RiderSilhouette;
