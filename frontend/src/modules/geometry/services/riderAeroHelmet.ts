/**
 * Minimalist aerodynamic road / gravel helmet of the cyclist mascot.
 *
 * Front-view aero shell: low swept temples, a flat streamlined crown and a
 * gently bowed brow rim (instead of the classic round vented dome), four slim
 * swept vent slots and two thin chin straps. The shell is filled with the
 * signature orange brand anchor by `RiderSilhouette`; only the geometry lives
 * here. The bare head stays visible (`openFace`), exactly like a real road lid.
 */
import { px } from './riderHelmetParts';
import type { HelmetFigure } from './riderHelmetParts';

/** Aero shell + four slim vents, centred on the head. */
export function buildAeroHelmet(cx: number, cy: number): HelmetFigure {
  const shell = [
    `M ${px(cx - 12.4)} ${px(cy - 1)}`,
    // Low swept temple rising into the streamlined crown.
    `C ${px(cx - 13.1)} ${px(cy - 8.4)} ${px(cx - 10.6)} ${px(cy - 13.6)} ${px(cx - 5.6)} ${px(cy - 16.2)}`,
    `C ${px(cx - 3.6)} ${px(cy - 17.2)} ${px(cx - 1.4)} ${px(cy - 17.6)} ${px(cx)} ${px(cy - 17.6)}`,
    `C ${px(cx + 1.4)} ${px(cy - 17.6)} ${px(cx + 3.6)} ${px(cy - 17.2)} ${px(cx + 5.6)} ${px(cy - 16.2)}`,
    `C ${px(cx + 10.6)} ${px(cy - 13.6)} ${px(cx + 13.1)} ${px(cy - 8.4)} ${px(cx + 12.4)} ${px(cy - 1)}`,
    // Bowed aero brow rim hugging the skull.
    `Q ${px(cx)} ${px(cy - 2.2)} ${px(cx - 12.4)} ${px(cy - 1)}`,
    'Z',
  ].join(' ');

  // Four slim swept vent channels, mirrored around the crown.
  const vents = [
    `M ${px(cx - 8.4)} ${px(cy - 9.2)} C ${px(cx - 7.8)} ${px(cy - 7.2)} ${px(cx - 7.6)} ${px(cy - 5.4)} ${px(cx - 8.2)} ${px(cy - 3.6)}`,
    `M ${px(cx - 3.2)} ${px(cy - 13.6)} C ${px(cx - 2.6)} ${px(cy - 10.4)} ${px(cx - 2.4)} ${px(cy - 6.8)} ${px(cx - 3)} ${px(cy - 3.2)}`,
    `M ${px(cx + 3.2)} ${px(cy - 13.6)} C ${px(cx + 2.6)} ${px(cy - 10.4)} ${px(cx + 2.4)} ${px(cy - 6.8)} ${px(cx + 3)} ${px(cy - 3.2)}`,
    `M ${px(cx + 8.4)} ${px(cy - 9.2)} C ${px(cx + 7.8)} ${px(cy - 7.2)} ${px(cx + 7.6)} ${px(cy - 5.4)} ${px(cx + 8.2)} ${px(cy - 3.6)}`,
  ];

  return {
    shell,
    vents,
    details: [
      `M ${px(cx - 10.4)} ${px(cy - 0.2)} L ${px(cx - 1.6)} ${px(cy + 10.4)}`,
      `M ${px(cx + 10.4)} ${px(cy - 0.2)} L ${px(cx + 1.6)} ${px(cy + 10.4)}`,
    ],
    openFace: true,
  };
}

export default buildAeroHelmet;
