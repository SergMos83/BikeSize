/**
 * Viral chat-copy action of Tab 1 (`@BikeTPCbot` template, no `https://` links).
 *
 * Runs under jsdom: the real component is mounted, the click is dispatched and
 * the clipboard / haptics / telemetry are stubs.
 */
// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import ShareResultButton, {
  SHARE_BUTTON_LABEL,
  SHARE_COPIED_LABEL,
} from '../ShareResultButton';
import {
  CHAT_BOT_HANDLE,
  CHAT_SHARE_CALL_TO_ACTION,
  buildChatShareText,
} from '../../services/chatShareText';
import { COPY_CONFIRMATION_MS } from '../../services/copyChatResult';
import type { FitResult } from '../../math/calculator';
import type { MatchedBike, RiderProfile } from '../../types/geometry.types';
import { trackEvent } from '../../../../shared/analytics/trackEvent';

vi.mock('../../../../shared/analytics/trackEvent', () => ({
  trackEvent: vi.fn(),
  default: vi.fn(),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const PROFILE: RiderProfile = {
  discipline: 'gravel',
  heightCm: 178,
  inseamCm: 83,
  isInseamEstimated: false,
};

const RESULT: FitResult = {
  recommendedSizeLabel: 'M / 54',
  targetStackMm: 586,
  targetReachMm: 385,
  crankLengthMm: 172.5,
  toeOverlapRisk: false,
  warnings: [],
  isAnomaly: false,
  saddleHeightMm: 733,
  stemRangeMm: [80, 100],
  inseamCm: 83,
};

const TOP_MATCH: MatchedBike = {
  id: 'frame-grizl-m',
  brand: 'Canyon',
  model: 'Grizl CF',
  sizeLabel: 'M',
  stackMm: 585,
  reachMm: 387,
  ettMm: 565,
  stackDiffMm: 1,
  reachDiffMm: -2,
  fitScore: 96,
  badges: [],
};

/** The exact clipboard payload required by the specification. */
const EXPECTED_TEXT = [
  '🚲 Мой подбор рамы (гревел)',
  '📏 Рост 178 см · инсим 83 см → размер M / 54',
  '📐 Целевая геометрия: Stack 586 мм · Reach 385 мм',
  '🎯 Лучшее совпадение: Canyon Grizl CF (M) — 96%',
  '🔧 Высота седла: 733 мм · шатуны: 172.5 мм',
  '',
  CHAT_SHARE_CALL_TO_ACTION,
].join('\n');

let root: Root | null = null;
let container: HTMLDivElement | null = null;
let writeText: ReturnType<typeof vi.fn>;
let notificationOccurred: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.useFakeTimers();
  writeText = vi.fn(async (_text: string) => undefined);
  notificationOccurred = vi.fn();
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
  });
  Object.defineProperty(window, 'Telegram', {
    value: { WebApp: { HapticFeedback: { notificationOccurred } } },
    configurable: true,
  });
  vi.mocked(trackEvent).mockClear();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => {
    root?.unmount();
  });
  container?.remove();
  root = null;
  container = null;
  vi.useRealTimers();
  delete (window as Window & { Telegram?: unknown }).Telegram;
});

/** Mounts the real button inside jsdom. */
async function mountButton(topMatch: MatchedBike | undefined = TOP_MATCH): Promise<HTMLButtonElement> {
  await act(async () => {
    root?.render(<ShareResultButton profile={PROFILE} result={RESULT} topMatch={topMatch} />);
  });
  const button = container?.querySelector('button');
  if (!button) throw new Error('share button not rendered');
  return button;
}

/** Dispatches the real click and flushes the clipboard promise. */
async function clickButton(button: HTMLButtonElement): Promise<void> {
  await act(async () => {
    button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await Promise.resolve();
  });
}

describe('chat share text template', () => {
  it('renders the exact @BikeTPCbot message without any https:// link', () => {
    const text = buildChatShareText(PROFILE, RESULT, TOP_MATCH);
    expect(text).toBe(EXPECTED_TEXT);
    expect(text).not.toContain('https://');
    expect(text).not.toContain('t.me/');
    expect(text.endsWith(CHAT_BOT_HANDLE)).toBe(true);
  });

  it('omits the «Лучшее совпадение» row when the catalog returned no match', () => {
    const text = buildChatShareText(PROFILE, RESULT);
    expect(text).not.toContain('🎯');
    expect(text).toContain('🔧 Высота седла: 733 мм');
    expect(text.endsWith(CHAT_BOT_HANDLE)).toBe(true);
  });

  it('uses the 46 % estimate when the inseam is unknown', () => {
    const text = buildChatShareText({ ...PROFILE, isInseamEstimated: true }, RESULT);
    expect(text).toContain('инсим 82 см');
  });
});

describe('📋 Скопировать расчёт для чата — click behaviour', () => {
  it('copies the template, confirms for 2 s, fires the success haptic and telemetry', async () => {
    const button = await mountButton();
    expect(button.textContent).toBe(SHARE_BUTTON_LABEL);

    await clickButton(button);

    expect(writeText).toHaveBeenCalledTimes(1);
    const copied = String(writeText.mock.calls[0][0]);
    expect(copied).toBe(EXPECTED_TEXT);
    expect(copied).not.toContain('https://');

    expect(button.textContent).toBe(SHARE_COPIED_LABEL);
    expect(notificationOccurred).toHaveBeenCalledWith('success');
    expect(trackEvent).toHaveBeenCalledWith('share_copied', { discipline: 'gravel' });

    await act(async () => {
      vi.advanceTimersByTime(COPY_CONFIRMATION_MS);
    });
    expect(button.textContent).toBe(SHARE_BUTTON_LABEL);
  });

  it('keeps the idle label and shows the manual-copy hint when the clipboard fails', async () => {
    writeText.mockRejectedValueOnce(new Error('denied'));
    const button = await mountButton();

    await clickButton(button);

    expect(button.textContent).toBe(SHARE_BUTTON_LABEL);
    expect(container?.textContent).toContain('Не удалось скопировать');
    expect(notificationOccurred).not.toHaveBeenCalled();
    expect(trackEvent).not.toHaveBeenCalled();
  });
});
