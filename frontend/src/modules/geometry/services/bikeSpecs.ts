/**
 * Per-discipline reference numbers of the side-view bike drawing.
 *
 * Kept apart from `bikeGeometry` so the city / hybrid block (flat bar, taller
 * front end) never pushes the shared geometry builder near the 250 LOC limit.
 */
import type { Discipline } from '../types/geometry.types';

/** Per-discipline reference numbers (mm / degrees). */
export interface DisciplineSpec {
  wheelRadiusMm: number;
  bbDropMm: number;
  chainstayMm: number;
  wheelbaseMm: number;
  headTubeMm: number;
  htaDeg: number;
  staDeg: number;
  stemRiseMm: number;
  stemLengthMm: number;
  flatBar: boolean;
  /**
   * Height of the top-tube / seat-tube junction relative to the stack, in mm.
   * Negative values drop the junction (modern MTB standover), `+30` keeps the
   * classic road seat cluster just above the head tube top.
   */
  seatClusterDropMm: number;
}

/** 700c wheels are 350 mm radius, 29" MTB wheels 368 mm; BB drop per class. */
export const DISCIPLINE_SPECS: Record<Discipline, DisciplineSpec> = {
  road: {
    wheelRadiusMm: 350,
    bbDropMm: 70,
    chainstayMm: 410,
    wheelbaseMm: 995,
    headTubeMm: 150,
    htaDeg: 73,
    staDeg: 73.5,
    stemRiseMm: 30,
    stemLengthMm: 100,
    flatBar: false,
    seatClusterDropMm: 30,
  },
  gravel: {
    wheelRadiusMm: 352,
    bbDropMm: 72,
    chainstayMm: 425,
    wheelbaseMm: 1035,
    headTubeMm: 160,
    htaDeg: 71,
    staDeg: 73.5,
    stemRiseMm: 34,
    stemLengthMm: 90,
    flatBar: false,
    seatClusterDropMm: 5,
  },
  mtb: {
    wheelRadiusMm: 368,
    bbDropMm: 60,
    chainstayMm: 435,
    wheelbaseMm: 1160,
    headTubeMm: 110,
    htaDeg: 66,
    staDeg: 75,
    stemRiseMm: 26,
    stemLengthMm: 60,
    flatBar: true,
    seatClusterDropMm: -200,
  },
  city: {
    wheelRadiusMm: 350,
    bbDropMm: 65,
    chainstayMm: 430,
    wheelbaseMm: 1060,
    headTubeMm: 175,
    htaDeg: 70,
    staDeg: 73.5,
    stemRiseMm: 52,
    stemLengthMm: 80,
    flatBar: true,
    seatClusterDropMm: 20,
  },
};
