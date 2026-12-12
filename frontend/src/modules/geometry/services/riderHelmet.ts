/**
 * Discipline-specific helmet geometry of the measurement-card pictogram.
 *
 * Pure numbers: the rider figure only asks for the outline strings, the SVG
 * markup lives in `RiderSilhouette`. Two variants match the reference drawing:
 *
 * - `mtb` → closed full-face / enduro shell (brow V-vents, rounded goggle
 *   visor opening, small chin-bar vent cutout) that replaces the bare head;
 * - `road` / `gravel` → bare circular head with a domed road helmet on top,
 *   four oval vent cutouts and a thin chin strap hugging the jaw.
 */
import type { Discipline } from '../types/geometry.types';

/** Every path of one helmet, already in silhouette pixels. */
export interface HelmetFigure {
  /** Closed helmet silhouette (full-face shell or road dome). */
  shell: string;
  /** Vent cutouts, drawn with a thinner stroke. */
  vents: string[];
  /** Goggle opening / chin-strap lines, drawn with a thinner stroke. */
  details: string[];
  /** Small chin-bar vent cutout (full-face helmets only). */
  chinVent?: string;
  /** `true` when the bare head circle stays visible (vented road helmet). */
  openFace: boolean;
}

/** One decimal is plenty for SVG coordinates. */
const px = (value: number) => Math.round(value * 10) / 10;

/** Ellipse whose semi-major axis (`rx`) points along `deg`. */
function oval(cx: number, cy: number, rx: number, ry: number, deg: number): string {
  const rad = (deg * Math.PI) / 180;
  const ax = Math.cos(rad) * rx;
  const ay = Math.sin(rad) * rx;
  return [
    `M ${px(cx - ax)} ${px(cy - ay)}`,
    `A ${px(rx)} ${px(ry)} ${px(deg)} 0 1 ${px(cx + ax)} ${px(cy + ay)}`,
    `A ${px(rx)} ${px(ry)} ${px(deg)} 0 1 ${px(cx - ax)} ${px(cy - ay)}`,
    'Z',
  ].join(' ');
}

/** Rounded rectangle outline (goggle opening, chin vent). */
function roundedRect(x: number, y: number, w: number, h: number, r: number): string {
  const X = (offset: number) => px(x + offset);
  const Y = (offset: number) => px(y + offset);
  return [
    `M ${X(r)} ${Y(0)}`,
    `L ${X(w - r)} ${Y(0)}`,
    `A ${px(r)} ${px(r)} 0 0 1 ${X(w)} ${Y(r)}`,
    `L ${X(w)} ${Y(h - r)}`,
    `A ${px(r)} ${px(r)} 0 0 1 ${X(w - r)} ${Y(h)}`,
    `L ${X(r)} ${Y(h)}`,
    `A ${px(r)} ${px(r)} 0 0 1 ${X(0)} ${Y(h - r)}`,
    `L ${X(0)} ${Y(r)}`,
    `A ${px(r)} ${px(r)} 0 0 1 ${X(r)} ${Y(0)}`,
    'Z',
  ].join(' ');
}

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
    details: [roundedRect(cx - 8.4, cy - 5.2, 16.8, 7.6, 3.2)],
    chinVent: roundedRect(cx - 2, cy + 6, 4, 3, 1.2),
    openFace: false,
  };
}

/** Vented road / gravel helmet of the right reference figure. */
function vented(cx: number, cy: number): HelmetFigure {
  const shell = [
    `M ${px(cx - 11.8)} ${px(cy - 2.4)}`,
    `C ${px(cx - 12.8)} ${px(cy - 12.4)} ${px(cx - 6.8)} ${px(cy - 16)} ${px(cx)} ${px(cy - 16)}`,
    `C ${px(cx + 6.8)} ${px(cy - 16)} ${px(cx + 12.8)} ${px(cy - 12.4)} ${px(cx + 11.8)} ${px(cy - 2.4)}`,
    `Q ${px(cx)} ${px(cy - 1.6)} ${px(cx - 11.8)} ${px(cy - 2.4)}`,
    'Z',
  ].join(' ');
  // Four radial vent cutouts spread over the dome, none of them touching the rim.
  const vents = [-46, -16, 16, 46].map((deg) => {
    const rad = (deg * Math.PI) / 180;
    return oval(
      cx + Math.sin(rad) * 7.6,
      cy - 3.4 - Math.cos(rad) * 7.6,
      2.5,
      1.15,
      (Math.atan2(-Math.cos(rad), Math.sin(rad)) * 180) / Math.PI,
    );
  });
  return {
    shell,
    vents,
    details: [
      `M ${px(cx - 10.6)} ${px(cy - 1.6)} L ${px(cx - 1.4)} ${px(cy + 10.4)}`,
      `M ${px(cx + 10.6)} ${px(cy - 1.6)} L ${px(cx + 1.4)} ${px(cy + 10.4)}`,
    ],
    openFace: true,
  };
}

/** Urban commuter helmet: vented hybrid dome with a brow visor line. */
function urban(cx: number, cy: number): HelmetFigure {
  const base = vented(cx, cy);
  return {
    ...base,
    details: [
      ...base.details,
      `M ${px(cx - 11.4)} ${px(cy - 4.6)} Q ${px(cx)} ${px(cy - 8.4)} ${px(cx + 11.4)} ${px(cy - 4.6)}`,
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
  return vented(center, headCY);
}
