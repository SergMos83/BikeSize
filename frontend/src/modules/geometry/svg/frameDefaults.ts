/**
 * Per-discipline fallbacks for the real-geometry node solver.
 *
 * The catalogue does not store every frame dimension yet, so missing DB fields
 * (`head_tube_length`, `seat_tube_length`, `chainstay`, `bb_drop`, `wheelbase`)
 * fall back to these realistic class defaults instead of breaking the drawing.
 */
import type { Discipline } from '../types/geometry.types';
import { roundMm } from '../services/bikeGeometry';

export interface DisciplineFrameDefaults {
  wheelRadiusMm: number;
  bbDropMm: number;
  chainstayMm: number;
  wheelbaseMm: number;
  headTubeMm: number;
  htaDeg: number;
  staDeg: number;
}

/** 700c ≈ 350 mm radius, 29" MTB ≈ 368 mm; BB drop / stays / wheelbase per class. */
export const FRAME_DEFAULTS: Record<Discipline, DisciplineFrameDefaults> = {
  road: {
    wheelRadiusMm: 350,
    bbDropMm: 70,
    chainstayMm: 410,
    wheelbaseMm: 995,
    headTubeMm: 150,
    htaDeg: 73,
    staDeg: 73.5,
  },
  gravel: {
    wheelRadiusMm: 352,
    bbDropMm: 72,
    chainstayMm: 425,
    wheelbaseMm: 1035,
    headTubeMm: 160,
    htaDeg: 71,
    staDeg: 73.5,
  },
  mtb: {
    wheelRadiusMm: 368,
    bbDropMm: 60,
    chainstayMm: 435,
    wheelbaseMm: 1160,
    headTubeMm: 110,
    htaDeg: 66,
    staDeg: 75,
  },
  city: {
    wheelRadiusMm: 350,
    bbDropMm: 65,
    chainstayMm: 430,
    wheelbaseMm: 1060,
    headTubeMm: 175,
    htaDeg: 70,
    staDeg: 73.5,
  },
};

/** Class defaults of one discipline (unknown discipline → road). */
export function frameDefaults(discipline: Discipline): DisciplineFrameDefaults {
  return FRAME_DEFAULTS[discipline] ?? FRAME_DEFAULTS.road;
}

/** Wheel radius from a catalogue wheel size (inches) or the class default. */
export function resolveWheelRadius(
  discipline: Discipline,
  wheelSize?: number | null,
): number {
  if (typeof wheelSize === 'number' && Number.isFinite(wheelSize) && wheelSize > 0) {
    return roundMm((wheelSize * 25.4) / 2);
  }
  return frameDefaults(discipline).wheelRadiusMm;
}
