/**
 * Chat-friendly fit summary copied by the viral «📋 Скопировать расчёт для чата»
 * button (Tab 1).
 *
 * Why no `https://` links: Telegram anti-spam bots delete messages that carry a
 * raw URL from a mini app, so the message ends with the plain `@BikeTPCbot`
 * handle instead — Telegram links it automatically and the copy survives.
 */
import type { Discipline, MatchedBike, RiderProfile } from '../types/geometry.types';
import type { FitResult } from '../math/calculator';

/** Growth-loop bot handle (no `https://` prefix, so the message is not filtered). */
export const CHAT_BOT_HANDLE = '@BikeTPCbot';

/** Closing call-to-action of every copied message. */
export const CHAT_SHARE_CALL_TO_ACTION = `Проверить свою ростовку по 1700+ рамам 👉 ${CHAT_BOT_HANDLE}`;

/** Russian label of every discipline used inside the shared message. */
export const DISCIPLINE_LABEL: Record<Discipline, string> = {
  road: 'шоссе',
  gravel: 'гревел',
  mtb: 'МТБ',
  city: 'город',
};

/** Fallback inseam estimate (46 % of the height) used when it is unknown. */
const ESTIMATED_INSEAM_RATIO = 0.46;

/** Whole centimetres of the measured (or estimated) inseam. */
function resolveInseamCm(profile: RiderProfile): number {
  const value = profile.isInseamEstimated
    ? profile.heightCm * ESTIMATED_INSEAM_RATIO
    : profile.inseamCm;
  return Math.round(value);
}

/**
 * Builds the exact clipboard payload: five emoji rows, a blank line and the
 * `@BikeTPCbot` call-to-action. The top-match row is omitted when the catalog
 * returned nothing (a fresh / offline install).
 */
export function buildChatShareText(
  profile: RiderProfile,
  result: FitResult,
  topMatch?: MatchedBike,
): string {
  const lines = [
    `🚲 Мой подбор рамы (${DISCIPLINE_LABEL[profile.discipline]})`,
    `📏 Рост ${Math.round(profile.heightCm)} см · инсим ${resolveInseamCm(profile)} см → размер ${result.recommendedSizeLabel}`,
    `📐 Целевая геометрия: Stack ${Math.round(result.targetStackMm)} мм · Reach ${Math.round(result.targetReachMm)} мм`,
  ];
  if (topMatch) {
    lines.push(
      `🎯 Лучшее совпадение: ${topMatch.brand} ${topMatch.model} (${topMatch.sizeLabel}) — ${Math.round(topMatch.fitScore)}%`,
    );
  }
  const crankFit = result.crankFitAdjustments;
  const crankNote = crankFit?.isModified
    ? `шатуны: ${result.crankLengthMm} мм (выбрано, рек. ${crankFit.recommendedCrankMm} мм)`
    : `шатуны: ${result.crankLengthMm} мм`;
  lines.push(
    `🔧 Высота седла: ${Math.round(result.saddleHeightMm)} мм · ${crankNote}`,
    '',
    CHAT_SHARE_CALL_TO_ACTION,
  );
  return lines.join('\n');
}
