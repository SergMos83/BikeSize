/**
 * Visual presets of the Tab 1 silhouette.
 *
 * The geometry itself (joint coordinates, wheel radius, handlebar polyline) comes
 * from `services/bikeGeometry`; this module only decides how each discipline is
 * *drawn*: tube thicknesses, fork construction and the small modern details
 * (disc rotors, rear derailleur cage). Keeping the numbers here lets
 * `BikeSilhouette` stay a thin renderer.
 */
import type { Discipline } from '../types/geometry.types';

/** Frame joints the renderer can connect with a tube. */
export type SilhouetteJoint = 'bb' | 'stTop' | 'htTop' | 'htBot' | 'rearAxle' | 'frontAxle';

export interface SilhouetteTube {
  id: string;
  from: SilhouetteJoint;
  to: SilhouetteJoint;
  /** Outer tube diameter in SVG pixels. */
  width: number;
}

/** `suspension` = two-stage MTB fork, the rigid styles = slim tapered blades. */
export type ForkStyle = 'suspension' | 'slimRigid' | 'gravelRigid';

export interface ForkPreset {
  style: ForkStyle;
  /** Lower leg / rigid blade outer diameter. */
  blade: number;
  /** Upper stanchion diameter (suspension forks only). */
  stanchion: number;
  /** Half-length of the fork-crown bridge in pixels. */
  crown: number;
}

export interface SilhouettePreset {
  tubes: readonly SilhouetteTube[];
  fork: ForkPreset;
  /** Disc brake rotor ring, as a fraction of the wheel radius. */
  rotorRatio: number;
  /** Minimal rear derailleur cage below the rear axle. */
  derailleur: boolean;
}

/** Main-triangle / rear-triangle tubes in drawing order. */
const tubes = (
  down: number,
  top: number,
  seat: number,
  head: number,
  chainstay: number,
  seatstay: number,
): readonly SilhouetteTube[] => [
  { id: 'down-tube', from: 'htBot', to: 'bb', width: down },
  { id: 'top-tube', from: 'htTop', to: 'stTop', width: top },
  { id: 'seat-tube', from: 'bb', to: 'stTop', width: seat },
  { id: 'head-tube', from: 'htTop', to: 'htBot', width: head },
  { id: 'chainstay', from: 'bb', to: 'rearAxle', width: chainstay },
  { id: 'seatstay', from: 'stTop', to: 'rearAxle', width: seatstay },
];

/**
 * Per-discipline drawing presets.
 *
 * `mtb` gets the beefiest tubes + suspension fork, `road` the slimmest steel-like
 * tubes, `gravel` sits between them and `city` uses a sturdy commuter mix.
 */
export const SILHOUETTE_PRESETS: Record<Discipline, SilhouettePreset> = {
  mtb: {
    tubes: tubes(6.6, 5, 4.9, 6.2, 3.2, 3),
    fork: { style: 'suspension', blade: 7.4, stanchion: 4.2, crown: 9 },
    rotorRatio: 0.24,
    derailleur: true,
  },
  road: {
    tubes: tubes(5, 3.8, 3.9, 4.6, 2.7, 2.5),
    fork: { style: 'slimRigid', blade: 3.4, stanchion: 3.4, crown: 5.4 },
    rotorRatio: 0.22,
    derailleur: true,
  },
  gravel: {
    tubes: tubes(5.3, 4.1, 4.2, 4.9, 3, 2.8),
    fork: { style: 'gravelRigid', blade: 4.4, stanchion: 4.4, crown: 6.2 },
    rotorRatio: 0.23,
    derailleur: true,
  },
  city: {
    tubes: tubes(5.2, 4.2, 4.3, 4.8, 2.9, 2.7),
    fork: { style: 'slimRigid', blade: 3.8, stanchion: 3.8, crown: 5.8 },
    rotorRatio: 0.22,
    derailleur: true,
  },
};
