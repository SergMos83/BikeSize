import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { FlexibilityIcon } from '../FlexibilityIcon';

/** Server-rendered SVG markup of one flexibility icon (hook-free component). */
const render = (level: 'low' | 'medium' | 'high', active = false): string =>
  renderToStaticMarkup(<FlexibilityIcon level={level} active={active} />);

/** Every coordinate pair of the path data, read as `[x, y]` tuples. */
const points = (markup: string): Array<[number, number]> =>
  [...markup.matchAll(/ d="([^"]+)"/g)].flatMap(([, d]) =>
    [...d.matchAll(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)].map(
      (m) => [Number(m[1]), Number(m[2])] as [number, number],
    ),
  );

describe('FlexibilityIcon — standing forward folds', () => {
  it('draws straight vertical legs standing on the ground line', () => {
    const markup = render('high');
    // Legs: two vertical lines from the hip down to y = 28.6.
    expect(markup).toContain('M 13.8 14.6 L 13.8 28.6 M 17.2 14.6 L 17.2 28.6');
    expect(markup).toContain('y1="29"');
  });

  it('bends the torso from the static hip in every level', () => {
    const low = render('low');
    const medium = render('medium');
    const high = render('high');
    for (const markup of [low, medium, high]) {
      expect(markup).toContain('M 16 15.2 Q');
    }
    // The deep fold arches the back far lower than the shallow bend.
    const shoulderY = (markup: string): number => {
      const match = /Q \d+(?:\.\d+)? \d+(?:\.\d+)? (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)/.exec(markup);
      return match ? Number(match[2]) : Number.NaN;
    };
    expect(shoulderY(high)).toBeGreaterThan(shoulderY(medium));
    expect(shoulderY(medium)).toBeGreaterThan(shoulderY(low));
  });

  it('keeps the head tucked by the knees and one palm flat above the ground', () => {
    const markup = render('high');
    const head = /<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/.exec(markup);
    expect(head).toBeTruthy();
    expect(Number(head?.[1])).toBeLessThan(22);
    expect(Number(head?.[2])).toBeGreaterThan(20);
    expect(Number(head?.[3])).toBeLessThan(2.5);
    // A flat palm line hovering above the ground line (never doubled on it).
    expect(markup).toContain('M 24.0 27.4 L 30.0 27.4');
    expect(markup).not.toContain('M 24.0 28.6 L 30.0 28.6');
  });

  it('draws all three levels with one fill="none" / 1.8 outline weight', () => {
    for (const level of ['low', 'medium', 'high'] as const) {
      const markup = render(level);
      const weights = [...markup.matchAll(/stroke-width="([^"]+)"/g)].map(([, w]) => w);
      expect(weights.length).toBeGreaterThan(0);
      expect(new Set(weights)).toEqual(new Set(['1.8']));
      // Outline only: every shape inherits `fill="none"`, no dark filled dot.
      expect(markup).toContain('fill="none"');
      expect(markup).not.toContain('fill="currentColor"');
      expect(markup).not.toContain('fill="#');
    }
  });

  it('renders the hand as an outline circle, identical in every level', () => {
    for (const level of ['low', 'medium', 'high'] as const) {
      expect(render(level)).toContain('r="1.3"');
    }
  });

  it('keeps the hand away from the head (no collapsed shape)', () => {
    const markup = render('high');
    const all = points(markup);
    // Every point stays inside the 40×32 icon box.
    for (const [x, y] of all) {
      expect(x).toBeGreaterThanOrEqual(4);
      expect(x).toBeLessThanOrEqual(36);
      expect(y).toBeGreaterThanOrEqual(8);
      expect(y).toBeLessThanOrEqual(29);
    }
  });

  it('switches the stroke to the accent colour when active', () => {
    expect(render('high', true)).toContain('stroke="#2E8BE6"');
    expect(render('high', false)).toContain('stroke="currentColor"');
  });
});
