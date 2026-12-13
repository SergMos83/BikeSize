/**
 * Shared parts of the mascot helmet builders.
 *
 * `HelmetFigure` is the only contract between the pure geometry modules and
 * `RiderSilhouette`; the primitives keep the path strings short and the
 * coordinates rounded to one decimal.
 */

/** Every path of one helmet, already in silhouette pixels. */
export interface HelmetFigure {
  /** Closed helmet silhouette (full-face shell or aero road shell). */
  shell: string;
  /** Vent cutouts, drawn with a thinner stroke. */
  vents: string[];
  /** Goggle opening / chin-strap lines, drawn with a thinner stroke. */
  details: string[];
  /** Small chin-bar vent cutout (full-face helmets only). */
  chinVent?: string;
  /** Filled goggle / visor opening (full-face helmets only). */
  visor?: string;
  /** `true` when the bare head circle stays visible (open-face helmet). */
  openFace: boolean;
}

/** One decimal is plenty for SVG coordinates. */
export const px = (value: number) => Math.round(value * 10) / 10;

/** Rounded rectangle outline (goggle / visor opening, chin vent). */
export function roundedRect(x: number, y: number, w: number, h: number, r: number): string {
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
