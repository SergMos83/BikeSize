/**
 * «Примерить на себя» diagnostics for the checked bikes.
 *
 * Pure helpers: they turn a frame + the rider's live targets into one clickable
 * diagnostic card and the personal fit tips rendered inside the geometry bottom
 * sheet. No React, no I/O — the UI only maps the result onto markup.
 */
import type { CatalogFrame, RiderProfile } from '../types/geometry.types';
import type { FitResult } from '../math/calculator';
import { explainFrame } from '../math/comparator';
import {
  REACH_TERM_SENTENCE,
  STACK_TERM_SENTENCE,
  TOE_OVERLAP_TERM,
  signedMm,
} from '../math/fitTerms';
import { FIT_WINDOW_MM } from './frameIndex';

/** Visual tone of a diagnostic card. */
export type DiagnosticTone = 'good' | 'warn';

/** Which catalogue slot the diagnostic belongs to (drives its colour). */
export type DiagnosticAccent = 'blue' | 'orange';

/** One clickable diagnostic card of the «Примерить на себя» block. */
export interface DiagnosticItem {
  frameId: string;
  /** Slot accent of the card border / title: blue `#2E8BE6`, orange `#F97316`. */
  accent: DiagnosticAccent;
  /** `Merida Big.Nine 500 (2018) · M` */
  title: string;
  /** `Стэк +12 мм · Рич −6 мм` */
  headline: string;
  /** `168–176 см по геометрии · Сбалансированная универсальная посадка` */
  detail: string;
  tone: DiagnosticTone;
}

/** Deltas of a frame against the rider targets. */
function deltas(frame: CatalogFrame, result: FitResult) {
  return {
    stack: frame.stackMm - result.targetStackMm,
    reach: frame.reachMm - result.targetReachMm,
  };
}

/** True when both metrics sit inside the matching engine window. */
function fitsTargets(frame: CatalogFrame, result: FitResult): boolean {
  const { stack, reach } = deltas(frame, result);
  return Math.abs(stack) <= FIT_WINDOW_MM && Math.abs(reach) <= FIT_WINDOW_MM;
}

/** One diagnostic card for a checked bike. */
export function buildDiagnostic(
  frame: CatalogFrame,
  sizeLabel: string,
  result: FitResult,
  accent: DiagnosticAccent = 'blue',
): DiagnosticItem {
  const { stack, reach } = deltas(frame, result);
  const info = explainFrame(frame);
  return {
    frameId: frame.id,
    accent,
    title: `${frame.brand} ${frame.model} · ${sizeLabel || frame.sizeLabel}`,
    headline: `${STACK_TERM_SENTENCE} ${signedMm(stack)} · ${REACH_TERM_SENTENCE} ${signedMm(reach)}`,
    detail: `${info.realHeightRangeCm[0]}–${info.realHeightRangeCm[1]} см по геометрии · ${info.postureVerdict}`,
    tone: fitsTargets(frame, result) ? 'good' : 'warn',
  };
}

/** Diagnostic cards for every checked bike, keeping its slot accent (blue / orange). */
export function buildDiagnostics(
  items: { frame: CatalogFrame; accent: DiagnosticAccent }[],
  result: FitResult,
): DiagnosticItem[] {
  return items.map((item) =>
    buildDiagnostic(item.frame, item.frame.sizeLabel, result, item.accent),
  );
}

/** Personal recommendations rendered at the top of the geometry bottom sheet. */
export function personalTips(
  frame: CatalogFrame,
  profile: RiderProfile,
  result: FitResult,
): string[] {
  const { stack, reach } = deltas(frame, result);
  const info = explainFrame(frame);
  const [minHeight, maxHeight] = info.realHeightRangeCm;
  const tips: string[] = [];

  if (Math.abs(stack) <= FIT_WINDOW_MM) {
    tips.push(`Высота руля в допуске (${signedMm(stack)}) — посадка останется привычной`);
  } else if (stack > 0) {
    tips.push(
      `Стэк выше цели на ${stack} мм: уберите 1–2 кольца под вынос или возьмите вынос с отрицательным углом`,
    );
  } else {
    tips.push(
      `Стэк ниже цели на ${Math.abs(stack)} мм: добавьте кольца под вынос или вынос с подъёмом`,
    );
  }

  if (Math.abs(reach) <= FIT_WINDOW_MM) {
    tips.push(`Рич в допуске (${signedMm(reach)}) — тянуться не придётся`);
  } else if (reach > 0) {
    tips.push(`Рич длиннее на ${reach} мм: компенсируйте выносом короче примерно на ${reach} мм`);
  } else {
    tips.push(
      `Рич короче на ${Math.abs(reach)} мм: подойдёт вынос длиннее на ${Math.abs(reach)} мм или руль с большим дропом`,
    );
  }

  if (profile.heightCm < minHeight - 1) {
    tips.push(`Геометрия рассчитана на рост ${minHeight}–${maxHeight} см — вы ниже окна рамы`);
  } else if (profile.heightCm > maxHeight + 1) {
    tips.push(`Геометрия рассчитана на рост ${minHeight}–${maxHeight} см — вы выше окна рамы`);
  } else {
    tips.push(`Ростовка попадает в ваш рост: ${minHeight}–${maxHeight} см по геометрии`);
  }

  if (result.toeOverlapRisk && frame.discipline !== 'mtb') {
    tips.push(`${TOE_OVERLAP_TERM}: на малой скорости носок может касаться колеса`);
  }

  return tips;
}
