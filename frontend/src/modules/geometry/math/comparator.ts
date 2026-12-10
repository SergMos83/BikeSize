import type {
  CatalogFrame,
  FrameComparisonSummary,
  FrameExplanation,
} from '../types/geometry.types';
import type { FitResult } from './calculator';

/** Stack divisor used by the road height estimator. */
const ROAD_STACK_DIVISOR = 3.12;
/** Stack divisor used by the gravel height estimator. */
const GRAVEL_STACK_DIVISOR = 3.24;
/** Threshold under which a metric delta is treated as "identical". */
const DELTA_EPSILON_MM = 3;

/** Estimates a realistic rider height window (cm) from frame stack / reach. */
function estimateRealHeightRangeCm(frame: CatalogFrame): [number, number] {
  if (frame.discipline === 'mtb') {
    const center = Math.round((frame.reachMm - 105) / 1.97 + 2);
    return [center - 5, center + 5];
  }
  const divisor =
    frame.discipline === 'gravel' ? GRAVEL_STACK_DIVISOR : ROAD_STACK_DIVISOR;
  const center = Math.round(frame.stackMm / divisor);
  return [center - 4, center + 4];
}

/** Maps the stack/reach ratio onto a plain-language posture verdict. */
function describePosture(frame: CatalogFrame, strRatio: number): string {
  if (frame.discipline === 'mtb') {
    return frame.reachMm >= 460
      ? 'Современная длинная трейловая геометрия'
      : 'Классическая маневренная кантрийная геометрия';
  }
  if (strRatio < 1.44) return 'Агрессивная гоночная посадка (низкий стакан)';
  if (strRatio <= 1.52) return 'Сбалансированная универсальная посадка';
  return 'Комфортная вертикальная посадка (эндуранс / туринг)';
}

/** Compares the brand's claimed height grid with the estimated real one. */
function describeMarketing(
  frame: CatalogFrame,
  realRange: [number, number],
): string {
  if (frame.claimedMinHeightCm === null || frame.claimedMaxHeightCm === null) {
    return 'Заявленный рост производителем не указан';
  }
  if (realRange[0] > frame.claimedMinHeightCm + DELTA_EPSILON_MM) {
    return 'Внимание: бренд маломерит по сравнению с реальной геометрией';
  }
  if (realRange[1] < frame.claimedMaxHeightCm - DELTA_EPSILON_MM) {
    return 'Внимание: рама крупнее заявленной сетки бренда';
  }
  return 'Заявленный рост производителя совпадает с реальной геометрией';
}

/** Explains a single frame: real sizing window, STR ratio and verdicts. */
export function explainFrame(frame: CatalogFrame): FrameExplanation {
  const strRatio = Number((frame.stackMm / frame.reachMm).toFixed(2));
  const realHeightRangeCm = estimateRealHeightRangeCm(frame);
  return {
    realHeightRangeCm,
    strRatio,
    postureVerdict: describePosture(frame, strRatio),
    marketingNote: describeMarketing(frame, realHeightRangeCm),
  };
}

/** Builds the Russian "feel" sentence for the reach delta. */
function describeLengthDelta(reachDeltaMm: number): string {
  if (reachDeltaMm > DELTA_EPSILON_MM) {
    return `Байк Б на ${reachDeltaMm} мм длиннее (посадка более растянутая)`;
  }
  if (reachDeltaMm < -DELTA_EPSILON_MM) {
    return `Байк Б на ${Math.abs(reachDeltaMm)} мм короче (посадка компактнее)`;
  }
  return 'По длине (Reach) рамы практически идентичны';
}

/** Builds the Russian "feel" sentence for the stack delta. */
function describeHeightDelta(stackDeltaMm: number): string {
  if (stackDeltaMm > DELTA_EPSILON_MM) {
    return `и на ${stackDeltaMm} мм выше по рулю`;
  }
  if (stackDeltaMm < -DELTA_EPSILON_MM) {
    return `и на ${Math.abs(stackDeltaMm)} мм ниже — потребуются проставочные кольца`;
  }
  return 'и близки по высоте рулевого стакана';
}

/** Manhattan distance from a frame geometry to the rider's target metrics. */
function fitDistance(
  frame: CatalogFrame,
  riderResult: FitResult,
): number {
  return (
    Math.abs(frame.stackMm - riderResult.targetStackMm) +
    Math.abs(frame.reachMm - riderResult.targetReachMm)
  );
}

/** Tells which of the two frames is closer to the rider's targets. */
function bestFrame(
  frameA: CatalogFrame,
  frameB: CatalogFrame,
  riderResult: FitResult,
): 'a' | 'b' | 'tie' {
  const distA = fitDistance(frameA, riderResult);
  const distB = fitDistance(frameB, riderResult);
  if (Math.abs(distA - distB) <= 5) return 'tie';
  return distA < distB ? 'a' : 'b';
}

/** Russian verdict for the `betterFrame` of `bestFrame`. */
function describeRiderFit(better: 'a' | 'b' | 'tie'): string {
  if (better === 'tie') return 'Оба байка одинаково близки к вашим параметрам';
  return better === 'a'
    ? 'Вам лучше подойдет Байк А (синий контур) — ближе к вашим целевым СТЭК и РИЧ'
    : 'Вам лучше подойдет Байк Б (оранжевый контур) — ближе к вашим целевым СТЭК и РИЧ';
}

/** Compares two frames and, optionally, scores them against a rider fit. */
export function compareTwoFrames(
  frameA: CatalogFrame,
  frameB: CatalogFrame,
  riderResult?: FitResult,
): FrameComparisonSummary {
  const stackDeltaMm = frameB.stackMm - frameA.stackMm;
  const reachDeltaMm = frameB.reachMm - frameA.reachMm;
  const betterFrame = riderResult ? bestFrame(frameA, frameB, riderResult) : 'tie';

  return {
    stackDeltaMm,
    reachDeltaMm,
    feelVerdict: `${describeLengthDelta(reachDeltaMm)}, ${describeHeightDelta(stackDeltaMm)}`,
    riderFitVerdict: riderResult ? describeRiderFit(betterFrame) : null,
    betterFrame,
  };
}
