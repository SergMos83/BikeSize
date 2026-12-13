import type { Discipline } from '../types/geometry.types';
import { MASCOT_PALETTE } from '../services/mascotPalette';
import {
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
  /** Selects the helmet: aero road / gravel (`city` adds a visor) or MTB full-face. */
  discipline?: Discipline;
}

/**
 * Interactive cyclist mascot (`@BikeApp_bot` VeloGarage identity).
 *
 * One continuous filled silhouette (`var(--c-rider-fill)`, `var(--c-rider-stroke)`,
 * `2.4`) draws the rounded shoulders, the arms angled ~35° outward with rounded
 * hands, the torso and the two parted legs with rounded feet — exactly like the
 * reference pictogram, so no detached arm capsules exist. While «Размах рук» is
 * dragged the contour morphs into the horizontal T-pose (cross-faded with the
 * resting contour) and the `↔ {armSpan} см` badge appears above the helmet.
 *
 * The helmet itself depends on `discipline`: a minimalist **aerodynamic**
 * open-face shell (signature orange `var(--c-helmet-fill)`, slim vents, chin
 * straps) for road / gravel, the same aero shell with an urban visor for `city`
 * and a closed full-face shell for MTB. Both palette values are theme tokens
 * (`index.css`), so a light / dark switch repaints the mascot instantly.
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
        data-mascot="cyclist"
        fill={MASCOT_PALETTE.bodyFill}
        stroke={MASCOT_PALETTE.bodyStroke}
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

        {/* The bare head stays visible under the open-face road / gravel helmet. */}
        {helmet.openFace ? (
          <circle cx={CENTER} cy={figure.headCY} r={figure.headRadius} />
        ) : null}

        <g
          data-helmet={discipline}
          data-helmet-style={discipline === 'mtb' ? 'full-face' : 'aero'}
        >
          <path
            d={helmet.shell}
            fill={MASCOT_PALETTE.helmetFill}
            stroke={MASCOT_PALETTE.helmetLine}
          />
          {helmet.visor ? (
            <path
              data-helmet-visor="true"
              d={helmet.visor}
              fill={MASCOT_PALETTE.helmetVent}
              stroke="none"
            />
          ) : null}
          {helmet.vents.map((d) => (
            <path
              key={d}
              d={d}
              fill="none"
              stroke={MASCOT_PALETTE.helmetVent}
              strokeWidth="1.4"
            />
          ))}
          {helmet.details.map((d) => (
            <path
              key={d}
              d={d}
              fill="none"
              stroke={MASCOT_PALETTE.helmetVent}
              strokeWidth="1.5"
            />
          ))}
          {helmet.chinVent ? (
            <path
              d={helmet.chinVent}
              fill="none"
              stroke={MASCOT_PALETTE.helmetVent}
              strokeWidth="1.4"
            />
          ) : null}
        </g>
      </g>
    </svg>
  );
}

export default RiderSilhouette;
