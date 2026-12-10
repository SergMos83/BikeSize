import type { Flexibility } from '../types/geometry.types';

/** Side-profile geometry of one standing forward fold (40×32 icon box). */
interface Fold {
  /** Spine control point — the rounded back arching over the static hips. */
  midX: number;
  midY: number;
  /** Bending shoulder; the torso always pivots at the hips. */
  shoulderX: number;
  shoulderY: number;
  headX: number;
  headY: number;
  headR: number;
  elbowX: number;
  elbowY: number;
  handX: number;
  handY: number;
}

/** Hips and ground line of the standing side profile (the legs never move). */
const HIP: readonly [number, number] = [16, 15.2];
const ICON_GROUND_Y = 29;
/** Standing legs: two straight vertical lines on the ground line. */
const LEG_FRONT_X = 13.8;
const LEG_BACK_X = 17.2;
const LEG_TOP_Y = 14.6;
const LEG_FOOT_Y = ICON_GROUND_Y - 0.4;

const FOLDS: Record<Flexibility, Fold> = {
  // ~45° forward bend, the hands stop at knee level.
  low: {
    midX: 20.6,
    midY: 11.8,
    shoulderX: 23.4,
    shoulderY: 11.2,
    headX: 26.8,
    headY: 10.6,
    headR: 2.5,
    elbowX: 26.2,
    elbowY: 15,
    handX: 26.8,
    handY: 19.4,
  },
  // ~95° bend, the fingertips reach shin level.
  medium: {
    midX: 20.2,
    midY: 13,
    shoulderX: 23.8,
    shoulderY: 15.2,
    headX: 27.2,
    headY: 15.8,
    headR: 2.5,
    elbowX: 26.6,
    elbowY: 20,
    handX: 27.2,
    handY: 24.4,
  },
  // Deep fold: rounded back, head tucked by the knees, palm flat above the ground line.
  high: {
    midX: 20.2,
    midY: 14.4,
    shoulderX: 21.4,
    shoulderY: 19.2,
    headX: 20.4,
    headY: 22.8,
    headR: 2.1,
    elbowX: 26.8,
    elbowY: 23.6,
    handX: 27.2,
    handY: 27.2,
  },
};

/**
 * One outline weight for every level: the 1st, 2nd and 3rd icons must read as
 * identical strokes (no accidental fills, no double-drawn dark shapes).
 */
const FOLD_STROKE = 1.8;

export interface FlexibilityIconProps {
  level: Flexibility;
  active: boolean;
}

/**
 * «Гибкость спины» pictogram: a standing side profile with straight vertical
 * legs on the ground line and a torso that bends at the static hip. All three
 * levels share one `fill="none"` outline weight (`1.8`): the deep fold arches
 * the rounded back down, tucks the head against the knees and rests one flat palm
 * above the ground line — no filled dot, no heavier stroke than the other icons.
 */
export function FlexibilityIcon({ level, active }: FlexibilityIconProps) {
  const stroke = active ? '#2E8BE6' : 'currentColor';
  const fold = FOLDS[level];

  return (
    <svg viewBox="0 0 40 32" className="h-8 w-10" aria-hidden="true">
      {/* Ground line the straight legs stand on. */}
      <line
        x1="4"
        y1={ICON_GROUND_Y}
        x2="36"
        y2={ICON_GROUND_Y}
        stroke="currentColor"
        strokeOpacity="0.35"
        strokeWidth={FOLD_STROKE}
        strokeLinecap="round"
      />
      <g
        fill="none"
        stroke={stroke}
        strokeWidth={FOLD_STROKE}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* Two straight vertical legs. */}
        <path
          d={`M ${LEG_FRONT_X} ${LEG_TOP_Y} L ${LEG_FRONT_X} ${LEG_FOOT_Y} M ${LEG_BACK_X} ${LEG_TOP_Y} L ${LEG_BACK_X} ${LEG_FOOT_Y}`}
        />
        {/* Spine: hips → smoothly arched back → shoulder. */}
        <path
          d={`M ${HIP[0]} ${HIP[1]} Q ${fold.midX} ${fold.midY} ${fold.shoulderX} ${fold.shoulderY}`}
        />
        {/* Head hanging from the bending shoulder. */}
        <circle cx={fold.headX} cy={fold.headY} r={fold.headR} />
        {/* Arm reaching down from the shoulder. */}
        <path
          d={`M ${fold.shoulderX} ${fold.shoulderY} Q ${fold.elbowX} ${fold.elbowY} ${fold.handX} ${fold.handY}`}
        />
        {/* Flat palm resting above the ground line (deep fold only). */}
        {level === 'high' ? (
          <path
            d={`M ${(fold.handX - 3.2).toFixed(1)} ${(fold.handY + 0.2).toFixed(1)} L ${(fold.handX + 2.8).toFixed(1)} ${(fold.handY + 0.2).toFixed(1)}`}
          />
        ) : null}
        {/* Hand tip: an outline circle, never a filled dark dot. */}
        <circle cx={fold.handX} cy={fold.handY} r="1.3" />
      </g>
    </svg>
  );
}

export default FlexibilityIcon;
