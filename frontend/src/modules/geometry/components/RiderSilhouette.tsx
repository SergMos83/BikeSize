import type { Discipline } from '../types/geometry.types';
import {
  SILHOUETTE_ACCENT as ACCENT,
  SILHOUETTE_STROKE,
  SILHOUETTE_VIEW,
  buildRiderFigure,
} from '../services/riderFigure';
import SilhouetteDimensions from './SilhouetteDimensions';

const { width: VB_W, groundY: GROUND_Y, center: CENTER } = SILHOUETTE_VIEW;

export interface RiderSilhouetteProps {
  heightCm: number;
  /** Effective inseam (already resolves the 46% estimate in the parent). */
  inseamCm: number;
  /** Pro mode arm span; drives the T-pose span and its badge. */
  armSpanCm?: number;
  /** True only while «Размах рук» is being dragged — shows the T-pose. */
  tPose?: boolean;
  /** Selects the helmet: full-face (`mtb`) or vented road / gravel. */
  discipline?: Discipline;
}

/**
 * Interactive cyclist pictogram of the body-measurement card.
 *
 * One continuous outline-only stroke (`fill="none"`, `#2E8BE6`, `2.4`) draws the
 * rounded shoulders, the arms angled ~35° outward with rounded hands, the torso
 * and the two parted legs with rounded feet — exactly like the reference
 * pictogram, so no detached arm capsules exist. While «Размах рук» is dragged
 * the contour morphs into the horizontal T-pose (cross-faded with the resting
 * contour) and the `↔ {armSpan} см` badge appears above the helmet. The helmet
 * itself depends on `discipline`: a closed full-face shell with brow V-vents,
 * goggles and a chin vent for MTB, a vented dome + chin strap for road / gravel.
 * Crown-to-ground follows «Рост», the crotch line follows «Ноги (инсим)»;
 * horizontal proportions never change. Callouts live in `SilhouetteDimensions`.
 */
export function RiderSilhouette({
  heightCm,
  inseamCm,
  armSpanCm,
  tPose = false,
  discipline = 'road',
}: RiderSilhouetteProps) {
  const figure = buildRiderFigure({ heightCm, inseamCm, armSpanCm, discipline });
  const spanCm = armSpanCm ?? heightCm;
  const inTPose = tPose && armSpanCm !== undefined;
  const { helmet } = figure;

  return (
    <svg
      viewBox={`0 0 ${VB_W} ${GROUND_Y + 6}`}
      className="h-[236px] w-full"
      role="img"
      aria-label={`Силуэт велосипедиста: рост ${heightCm} см, инсим ${inseamCm} см`}
    >
      <SilhouetteDimensions
        figure={figure}
        inseamCm={inseamCm}
        heightCm={heightCm}
        armSpanCm={inTPose ? spanCm : undefined}
        spanHalf={inTPose ? figure.fingertipHalf : undefined}
      />

      <g
        fill="none"
        stroke={ACCENT}
        strokeWidth={SILHOUETTE_STROKE}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* Unified outline; only these two pose groups cross-fade. */}
        <g
          className="silhouette-pose"
          style={{ opacity: inTPose ? 0 : 1 }}
          aria-hidden={inTPose}
        >
          <path d={figure.bodyPath} />
        </g>
        <g
          className="silhouette-pose"
          style={{ opacity: inTPose ? 1 : 0 }}
          aria-hidden={!inTPose}
        >
          <path d={figure.tPoseBodyPath} />
        </g>

        {/* The bare head stays visible under the vented road / gravel helmet. */}
        {helmet.openFace ? (
          <circle cx={CENTER} cy={figure.headCY} r={figure.headRadius} />
        ) : null}

        <g data-helmet={discipline}>
          <path d={helmet.shell} />
          {helmet.vents.map((d) => (
            <path key={d} d={d} strokeWidth="1.4" />
          ))}
          {helmet.details.map((d) => (
            <path key={d} d={d} strokeWidth="1.5" />
          ))}
          {helmet.chinVent ? <path d={helmet.chinVent} strokeWidth="1.4" /> : null}
        </g>
      </g>
    </svg>
  );
}

export default RiderSilhouette;
