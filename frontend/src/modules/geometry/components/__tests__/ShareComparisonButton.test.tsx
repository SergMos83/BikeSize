import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { CatalogFrame, RiderProfile } from '../../types/geometry.types';
import type { FitResult } from '../../math/calculator';
import type { CompareSlots } from '../../services/compareSlots';
import CompareTab from '../CompareTab';
import ShareComparisonButton from '../ShareComparisonButton';
import { SHARE_TITLE, shareComparison } from '../../services/shareComparison';
import {
  drawComparisonCard,
  renderComparisonPng,
  type ComparisonPngOptions,
} from '../../services/renderComparisonPng';
import { CARD_TITLE, CARD_WATERMARK, PNG_FILE_NAME } from '../../services/comparisonCardTheme';

vi.mock('../../hooks/useFrameCatalog', () => {
  const base = {
    discipline: 'road',
    claimedMinHeightCm: null,
    claimedMaxHeightCm: null,
    staDeg: 73.5,
    htaDeg: 73.5,
    standoverMm: 780,
    wheelbaseMm: 995,
    headTubeLengthMm: 150,
    seatTubeLengthMm: 540,
    chainstayMm: 410,
    bbDropMm: 70,
    forkRakeMm: 45,
    frontCenterMm: 590,
    trailMm: 58,
    wheelSize: 28,
    isCurrentMarket: true,
    modelYear: 2026,
  };
  const frames = [
    { ...base, id: 'frame-a-m', brand: 'Test', model: 'Road', sizeLabel: 'M', stackMm: 560, reachMm: 390, ettMm: 545 },
    { ...base, id: 'frame-b-l', brand: 'Other', model: 'Gravel', sizeLabel: 'L', stackMm: 585, reachMm: 402, ettMm: 560 },
  ];
  return {
    default: () => ({ frames, isLoading: false, error: null }),
    useFrameCatalog: () => ({ frames, isLoading: false, error: null }),
  };
});

const frame = (overrides: Partial<CatalogFrame> = {}): CatalogFrame => ({
  id: 'frame-a',
  brand: 'Test',
  model: 'Road',
  discipline: 'road',
  sizeLabel: 'M',
  stackMm: 560,
  reachMm: 390,
  ettMm: 545,
  claimedMinHeightCm: null,
  claimedMaxHeightCm: null,
  staDeg: 73.5,
  htaDeg: 73.5,
  standoverMm: 780,
  wheelbaseMm: 995,
  headTubeLengthMm: 150,
  seatTubeLengthMm: 540,
  chainstayMm: 410,
  bbDropMm: 70,
  forkRakeMm: 45,
  frontCenterMm: 590,
  trailMm: 58,
  wheelSize: 28,
  isCurrentMarket: true,
  modelYear: 2026,
  ...overrides,
});

const frameB = frame({
  id: 'frame-b',
  brand: 'Other',
  model: 'Gravel',
  sizeLabel: 'L',
  stackMm: 585,
  reachMm: 402,
  ettMm: 560,
});

const options = (overrides: Partial<ComparisonPngOptions> = {}): ComparisonPngOptions => ({
  frameA: frame(),
  frameB,
  alignment: 'ground',
  theme: 'dark',
  ...overrides,
});

const riderProfile: RiderProfile = {
  discipline: 'road',
  heightCm: 178,
  inseamCm: 83,
  isInseamEstimated: false,
};

const riderResult: FitResult = {
  recommendedSizeLabel: 'M / 54',
  targetStackMm: 565,
  targetReachMm: 390,
  crankLengthMm: 172.5,
  toeOverlapRisk: false,
  warnings: [],
  isAnomaly: false,
  saddleHeightMm: 730,
  stemRangeMm: [90, 100],
  inseamCm: 83,
};

const emptySlots: CompareSlots = {
  blueId: null,
  orangeId: null,
  activeSlot: 'blue',
  checked: { blue: true, orange: true },
};

/** Minimal recording 2D context: every canvas call is captured for assertions. */
function recordingContext() {
  const calls: string[] = [];
  const numbers: number[] = [];
  const ctx = new Proxy(
    {},
    {
      get(_target, prop) {
        if (typeof prop !== 'string') return undefined;
        return (...args: unknown[]) => {
          calls.push(`${prop}:${args.map((arg) => String(arg)).join('|')}`);
          for (const arg of args) if (typeof arg === 'number') numbers.push(arg);
        };
      },
      set: () => true,
    },
  ) as unknown as CanvasRenderingContext2D;
  return { ctx, calls, numbers };
}

describe('ShareComparisonButton — placement and visibility', () => {
  it('renders the share action for one or two selected bikes', () => {
    const single = renderToStaticMarkup(
      <ShareComparisonButton frameA={frame()} frameB={null} alignment="ground" />,
    );
    expect(single).toContain('data-share-comparison');
    expect(single).toContain('📤 Поделиться сравнением');
    expect(single).toContain('w-full');

    const empty = renderToStaticMarkup(
      <ShareComparisonButton frameA={null} frameB={null} alignment="bb" />,
    );
    expect(empty).toBe('');
  });

  it('is mounted at the bottom of the compare tab', () => {
    const markup = renderToStaticMarkup(
      <CompareTab
        riderProfile={riderProfile}
        riderResult={riderResult}
        slots={emptySlots}
        onSlotsChange={() => undefined}
      />,
    );
    expect(markup).toContain('data-share-comparison');
    expect(markup).toContain('Поделиться сравнением');
  });
});

describe('shareComparison — native share and desktop fallback', () => {
  it('posts the PNG file through navigator.share when files are supported', async () => {
    const share = vi.fn(async (_data: ShareData) => undefined);
    const track = vi.fn();
    const file = { name: PNG_FILE_NAME } as unknown as File;

    const outcome = await shareComparison(options(), {
      renderPng: async () => new Blob(['png'], { type: 'image/png' }),
      makeFile: () => file,
      share,
      canShare: () => true,
      track,
    });

    expect(outcome).toBe('shared');
    expect(track).toHaveBeenCalledTimes(1);
    const payload = share.mock.calls[0][0];
    expect(payload.files?.[0]).toBe(file);
    expect(payload.title).toBe(SHARE_TITLE);
    expect(payload.text).toContain('Test Road (2026)');
    expect(payload.text).toContain('Other Gravel (2026)');
  });

  it('downloads the PNG and copies the summary when sharing is unavailable', async () => {
    const download = vi.fn();
    const copyText = vi.fn(async (_text: string) => undefined);

    const outcome = await shareComparison(options({ alignment: 'bb' }), {
      renderPng: async () => new Blob(['png'], { type: 'image/png' }),
      share: null,
      canShare: null,
      download,
      copyText,
      track: () => undefined,
    });

    expect(outcome).toBe('downloaded');
    expect(download).toHaveBeenCalledWith(expect.anything(), PNG_FILE_NAME);
    expect(copyText).toHaveBeenCalledTimes(1);
    expect(copyText.mock.calls[0][0]).toContain('Выравнивание: по каретке');
  });

  it('reports an error when the canvas cannot be rendered', async () => {
    const download = vi.fn();
    const outcome = await shareComparison(options(), {
      renderPng: async () => {
        throw new Error('no canvas');
      },
      share: null,
      download,
      track: () => undefined,
    });

    expect(outcome).toBe('error');
    expect(download).not.toHaveBeenCalled();
  });

  it('rejects cleanly in a document-less environment', async () => {
    await expect(renderComparisonPng(options())).rejects.toThrow('Canvas is unavailable');
  });
});

describe('drawComparisonCard — branded 800x620 layout', () => {
  it('draws the header, both legend pills, the stage and the watermark', () => {
    const { ctx, calls, numbers } = recordingContext();
    drawComparisonCard(ctx, options({ alignment: 'bb', theme: 'light' }));

    const texts = calls.filter((call) => call.startsWith('fillText:')).join('\n');
    expect(texts).toContain(CARD_TITLE);
    expect(texts).toContain('По каретке');
    expect(texts).toContain('Test Road (2026) · M');
    expect(texts).toContain('Other Gravel (2026) · L');
    expect(texts).toContain('Stack 560');
    expect(texts).toContain('Wheelbase 995');
    expect(texts).toContain(CARD_WATERMARK);
    expect(calls.some((call) => call.startsWith('arc:'))).toBe(true);
    expect(calls.some((call) => call.startsWith('arcTo:'))).toBe(true);
    expect(numbers.every((value) => Number.isFinite(value))).toBe(true);
  });
});

