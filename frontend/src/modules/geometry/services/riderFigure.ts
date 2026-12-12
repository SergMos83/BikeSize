/**
 * Pure geometry of the measurement-card cyclist pictogram.
 *
 * Outline-only drawing that mirrors the reference pictogram: **one continuous
 * smooth contour** (rounded shoulders → arms angled ~35° outward with rounded
 * hands → torso sides → slightly parted legs with rounded feet) plus a circular
 * head with a discipline-specific helmet. The arms are part of the silhouette
 * contour — never detached capsules — and the same contour is also generated in
 * the horizontal T-pose so «Размах рук» can morph the arms.
 *
 * Only numbers live here; the SVG markup is in `RiderSilhouette` /
 * `SilhouetteDimensions`, the helmets in `riderHelmet`.
 */
import type { Discipline } from '../types/geometry.types';
import type { HelmetFigure } from './riderHelmet';
import { buildHelmet } from './riderHelmet';

const VB_W = 240;
const GROUND_Y = 226;
const CENTER = VB_W / 2;
/** Slider range of the «Рост» column. */
const HEIGHT_MIN_CM = 140;
const HEIGHT_MAX_CM = 215;
/** Drawn crown-to-ground height for the shortest / tallest rider. */
const MIN_FIGURE_PX = 118;
const MAX_FIGURE_PX = 188;
/** Fixed head radius — the helmet is drawn around it. */
const HEAD_RADIUS = 11;
/** Shared outline stroke width of every body part. */
export const SILHOUETTE_STROKE = 2.4;

/**
 * Fixed horizontal proportions. Nothing below is derived from the sliders:
 * height moves the crown up / down, inseam moves the crotch line, while the
 * shoulder width and the limb thickness keep the exact same clean proportions.
 */
const SHOULDER_HALF = 16;
/** Half thickness of the arm limb. */
const ARM_HALF = 4.2;
/** Shoulder → hand length and the outward lean of the hanging arm. */
const ARM_LENGTH = 44;
const ARM_ANGLE_DEG = 35;
/** Depth of the armpit notch under the shoulder line. */
const PIT_DEPTH = 9;
const TORSO_HALF = 13;
const HIP_HALF = 13.4;
const LEG_OUTER = 13.4;
const LEG_INNER = 4.6;
/** The legs converge slightly toward the feet. */
const FOOT_TAPER = 0.8;

const ARM_RAD = (ARM_ANGLE_DEG * Math.PI) / 180;
const ARM_SIN = Math.sin(ARM_RAD);
const ARM_COS = Math.cos(ARM_RAD);

/** Shared canvas constants of the drawing. */
export const SILHOUETTE_VIEW = {
  width: VB_W,
  groundY: GROUND_Y,
  center: CENTER,
  /** Left dashed inseam axis (next to the «Ноги (инсим)» slider). */
  inseamX: 58,
  /** Right solid height axis (next to the «Рост» slider). */
  heightX: 180,
} as const;

/** Accent of every outline, dimension line and pill. */
export const SILHOUETTE_ACCENT = '#2E8BE6';

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
/** One decimal is plenty for SVG coordinates. */
const px = (value: number) => Math.round(value * 10) / 10;
/** `x y` pair relative to the figure centre. */
const pt = (offsetX: number, y: number) => `${px(CENTER + offsetX)} ${px(y)}`;

/** Everything the SVG needs, already in silhouette pixels. */
export interface RiderFigure {
  figurePx: number;
  crownY: number;
  crotchY: number;
  headRadius: number;
  headCY: number;
  shoulderY: number;
  hipHalf: number;
  shoulderHalf: number;
  footY: number;
  /** Single continuous outline with the arms hanging ~35° outward. */
  bodyPath: string;
  /** Same outline with both arms morphed into the horizontal T-pose. */
  tPoseBodyPath: string;
  /** Centre line of the horizontal T-pose arms. */
  tPoseArmY: number;
  /** |x − center| of the outstretched fingertip in the T-pose. */
  fingertipHalf: number;
  /** Discipline-specific helmet around the head. */
  helmet: HelmetFigure;
}

/** Vertical anchors every outline variant shares. */
interface OutlineAnchors {
  shoulderY: number;
  armpitY: number;
  waistY: number;
  crotchY: number;
  footY: number;
  footR: number;
  fingertipHalf: number;
  /** City / hybrid flat bar: hands reach slightly further out and down. */
  flatBar: boolean;
}

/**
 * One continuous outline of the whole figure, described clockwise from the top
 * of the neck. `pose` only rewrites the two arm segments and the shoulder
 * anchor, so both variants share the torso / leg contour byte for byte.
 */
function buildOutline(a: OutlineAnchors, pose: 'rest' | 'tpose'): string {
  const { shoulderY, armpitY, waistY, crotchY, footY, footR } = a;
  const tPose = pose === 'tpose';
  const anchorY = shoulderY + 1.6 - (tPose ? ARM_HALF : 0);
  const flatBar = !tPose && a.flatBar;
  const handX = SHOULDER_HALF + ARM_SIN * ARM_LENGTH + (flatBar ? 5.5 : 0);
  const handY = anchorY + ARM_COS * ARM_LENGTH + (flatBar ? 2 : 0);
  const handOuter: [number, number] = [handX + ARM_COS * ARM_HALF, handY - ARM_SIN * ARM_HALF];
  const handInner: [number, number] = [handX - ARM_COS * ARM_HALF, handY + ARM_SIN * ARM_HALF];
  const r = px(ARM_HALF);
  const f = px(footR);
  const legOuterFoot = LEG_OUTER - FOOT_TAPER;

  const rightArm = tPose
    ? [
        `L ${pt(a.fingertipHalf - ARM_HALF, anchorY)}`,
        `A ${r} ${r} 0 0 1 ${pt(a.fingertipHalf - ARM_HALF, anchorY + 2 * ARM_HALF)}`,
        `L ${pt(TORSO_HALF, anchorY + 2 * ARM_HALF)}`,
      ]
    : [
        // Rounded deltoid flowing into the outer arm — no shoulder hinge.
        `C ${pt(SHOULDER_HALF + 4.8, anchorY + 4.4)} ${pt(handOuter[0] - ARM_SIN * 6, handOuter[1] - ARM_COS * 6)} ${pt(handOuter[0], handOuter[1])}`,
        `A ${r} ${r} 0 0 1 ${pt(handInner[0], handInner[1])}`,
        `Q ${pt(handInner[0] - 6, handInner[1] - 9)} ${pt(TORSO_HALF, armpitY)}`,
      ];

  const leftArm = tPose
    ? [
        `L ${pt(-TORSO_HALF, anchorY + 2 * ARM_HALF)}`,
        `L ${pt(-(a.fingertipHalf - ARM_HALF), anchorY + 2 * ARM_HALF)}`,
        `A ${r} ${r} 0 0 1 ${pt(-(a.fingertipHalf - ARM_HALF), anchorY)}`,
      ]
    : [
        `Q ${pt(-(handInner[0] - 6), handInner[1] - 9)} ${pt(-handInner[0], handInner[1])}`,
        `A ${r} ${r} 0 0 1 ${pt(-handOuter[0], handOuter[1])}`,
        `C ${pt(-(handOuter[0] - ARM_SIN * 6), handOuter[1] - ARM_COS * 6)} ${pt(-(SHOULDER_HALF + 4.8), anchorY + 4.4)} ${pt(-SHOULDER_HALF, anchorY)}`,
      ];

  return [
    // Symmetric shoulder arc: neck top → right shoulder → (mirrored) back to the neck.
    `M ${pt(0, shoulderY - 2)}`,
    `C ${pt(6, shoulderY - 2.8)} ${pt(SHOULDER_HALF - 3.6, shoulderY - 2.4)} ${pt(SHOULDER_HALF, anchorY)}`,
    ...rightArm,
    // Torso side flowing into the hip and the outer leg.
    `C ${pt(TORSO_HALF + 0.6, waistY)} ${pt(HIP_HALF, crotchY - 20)} ${pt(HIP_HALF, crotchY - 12)}`,
    `Q ${pt(LEG_OUTER, crotchY - 5)} ${pt(LEG_OUTER, crotchY + 4)}`,
    `L ${pt(legOuterFoot, footY - footR)}`,
    `A ${f} ${f} 0 0 1 ${pt(LEG_INNER, footY - footR)}`,
    `L ${pt(LEG_INNER, crotchY + 2)}`,
    // Parted legs: both inner lines meet at the crotch line.
    `Q ${pt(0, crotchY + 0.6)} ${pt(-LEG_INNER, crotchY + 2)}`,
    `L ${pt(-LEG_INNER, footY - footR)}`,
    `A ${f} ${f} 0 0 1 ${pt(-legOuterFoot, footY - footR)}`,
    `L ${pt(-LEG_OUTER, crotchY + 4)}`,
    `Q ${pt(-LEG_OUTER, crotchY - 5)} ${pt(-HIP_HALF, crotchY - 12)}`,
    `C ${pt(-HIP_HALF, crotchY - 20)} ${pt(-(TORSO_HALF + 0.6), waistY)} ${pt(-TORSO_HALF, armpitY)}`,
    ...leftArm,
    `C ${pt(-(SHOULDER_HALF - 3.6), shoulderY - 2.4)} ${pt(-6, shoulderY - 2.8)} ${pt(0, shoulderY - 2)}`,
    'Z',
  ].join(' ');
}

/** Builds the pictogram geometry for one height / inseam / arm-span triple. */
export function buildRiderFigure({
  heightCm,
  inseamCm,
  armSpanCm,
  discipline = 'road',
}: {
  heightCm: number;
  inseamCm: number;
  armSpanCm?: number;
  discipline?: Discipline;
}): RiderFigure {
  const heightT = clamp((heightCm - HEIGHT_MIN_CM) / (HEIGHT_MAX_CM - HEIGHT_MIN_CM), 0, 1);
  const figurePx = MIN_FIGURE_PX + heightT * (MAX_FIGURE_PX - MIN_FIGURE_PX);
  const crownY = GROUND_Y - figurePx;

  const inseamRatio = clamp(inseamCm / Math.max(heightCm, 1), 0.3, 0.65);
  const crotchY = GROUND_Y - inseamRatio * figurePx;

  const headRadius = HEAD_RADIUS;
  const headCY = crownY + headRadius;
  // The shoulder arc touches the chin — sloped shoulders, no floating head.
  const shoulderY = headCY + headRadius + 3;
  const footY = GROUND_Y - 1;
  const footR = (LEG_OUTER - FOOT_TAPER - LEG_INNER) / 2;
  const waistY = shoulderY + (crotchY - shoulderY) * 0.42;
  const fingertipHalf = armSpanHalf(armSpanCm ?? heightCm, heightCm, figurePx);
  const anchors: OutlineAnchors = {
    shoulderY,
    armpitY: shoulderY + PIT_DEPTH,
    waistY,
    crotchY,
    footY,
    footR,
    fingertipHalf,
    flatBar: discipline === 'city',
  };

  return {
    figurePx,
    crownY,
    crotchY,
    headRadius,
    headCY,
    shoulderY,
    hipHalf: HIP_HALF,
    shoulderHalf: SHOULDER_HALF,
    footY,
    bodyPath: buildOutline(anchors, 'rest'),
    tPoseBodyPath: buildOutline(anchors, 'tpose'),
    tPoseArmY: shoulderY + 1.6,
    fingertipHalf,
    helmet: buildHelmet({ discipline, center: CENTER, headCY }),
  };
}

/**
 * Horizontal half-span of the T-pose in silhouette pixels: the drawn figure is
 * `figurePx` tall for `heightCm`, so half an arm span maps linearly onto it.
 */
export function armSpanHalf(armSpanCm: number, heightCm: number, figurePx: number): number {
  const half = (armSpanCm / 2) * (figurePx / Math.max(heightCm, 1));
  return clamp(half, SHOULDER_HALF + 18, CENTER - 22);
}


