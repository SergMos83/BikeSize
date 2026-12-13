/**
 * Discipline-specific helmet geometry of the measurement-card pictogram.
 *
 * Pure numbers: the rider figure only asks for the outline strings, the SVG
 * markup lives in `RiderSilhouette`. The three variants:
 *
 * - `road` / `gravel` → minimalist **aerodynamic** open-face helmet
 *   (`riderAeroHelmet.ts`): low swept shell, slim vents, chin straps;
 * - `city` → the same aero shell plus a brow urban visor line;
 * - `mtb` → closed full-face / enduro shell (brow V-vents, rounded goggle
 *   visor opening, small chin-bar vent cutout) that replaces the bare head.
 */
import type { Discipline } from '../types/geometry.types';
import { buildAeroHelmet } from './riderAeroHelmet';
import type { HelmetFigure } from './riderHelmetParts';
import { px, roundedRect } from './riderHelmetParts';

export type { HelmetFigure } from './riderHelmetParts';

/** Full-face / enduro helmet of the left reference figure. */
function fullFace(cx: number, cy: number): HelmetFigure {
  const shell = [
    `M ${px(cx - 12.4)} ${px(cy + 1.6)}`,
    `C ${px(cx - 13.4)} ${px(cy - 10)} ${px(cx - 7.6)} ${px(cy - 15.4)} ${px(cx)} ${px(cy - 15.4)}`,
    `C ${px(cx + 7.6)} ${px(cy - 15.4)} ${px(cx + 13.4)} ${px(cy - 10)} ${px(cx + 12.4)} ${px(cy + 1.6)}`,
    `C ${px(cx + 11.6)} ${px(cy + 7.4)} ${px(cx + 6.4)} ${px(cy + 11.4)} ${px(cx)} ${px(cy + 11.4)}`,
    `C ${px(cx - 6.4)} ${px(cy + 11.4)} ${px(cx - 11.6)} ${px(cy + 7.4)} ${px(cx - 12.4)} ${px(cy + 1.6)}`,
    'Z',
  ].join(' ');
  return {
    shell,
    // Two brow V-vents under the crown, two wider side vents above the visor.
    vents: [
      `M ${px(cx - 3.4)} ${px(cy - 13.2)} L ${px(cx - 1.4)} ${px(cy - 9.6)}`,
      `M ${px(cx + 3.4)} ${px(cy - 13.2)} L ${px(cx + 1.4)} ${px(cy - 9.6)}`,
      `M ${px(cx - 8)} ${px(cy - 10.4)} L ${px(cx - 5)} ${px(cy - 7.8)}`,
      `M ${px(cx + 8)} ${px(cy - 10.4)} L ${px(cx + 5)} ${px(cy - 7.8)}`,
    ],
    details: [],
    visor: roundedRect(cx - 8.4, cy - 5.2, 16.8, 7.6, 3.2),
    chinVent: roundedRect(cx - 2, cy + 6, 4, 3, 1.2),
    openFace: false,
  };
}

/** Urban commuter helmet: aero shell with a brow visor line. */
function urban(cx: number, cy: number): HelmetFigure {
  const base = buildAeroHelmet(cx, cy);
  return {
    ...base,
    details: [
      ...base.details,
      `M ${px(cx - 11.6)} ${px(cy - 4.6)} Q ${px(cx)} ${px(cy - 8.4)} ${px(cx + 11.6)} ${px(cy - 4.6)}`,
    ],
  };
}

/** Helmet of the requested discipline, centred on the head. */
export function buildHelmet({
  discipline,
  center,
  headCY,
}: {
  discipline: Discipline;
  center: number;
  headCY: number;
}): HelmetFigure {
  if (discipline === 'mtb') return fullFace(center, headCY);
  if (discipline === 'city') return urban(center, headCY);
  return buildAeroHelmet(center, headCY);
}
