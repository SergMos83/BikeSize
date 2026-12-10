import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import RiderSilhouette from '../RiderSilhouette';

/** Server-rendered SVG markup of the silhouette (the component is hook-free). */
const render = (props: Parameters<typeof RiderSilhouette>[0]): string =>
  renderToStaticMarkup(<RiderSilhouette {...props} />);

/** Reads a numeric attribute that follows a class marker in the markup. */
const dimY = (markup: string, className: string): number => {
  const match = new RegExp(`class="${className}"[^>]*y1="(-?[\\d.]+)"`).exec(markup);
  return match ? Number(match[1]) : Number.NaN;
};

/** Both continuous body contours (rest pose + T-pose) start at the neck peak. */
const bodyPaths = (markup: string): string[] =>
  [...markup.matchAll(/<path d="(M 120 [^"]*)"/g)].map((match) => match[1]);

/** Content of the discipline helmet group (vents / straps / chin vent only). */
const helmetGroup = (markup: string): string => {
  const match = /<g data-helmet="[a-z]+">([\s\S]*?)<\/g>/.exec(markup);
  return match ? match[1] : '';
};

describe('RiderSilhouette — measurement card drawing', () => {
  it('draws an outline-only cyclist pictogram in the accent colour', () => {
    const markup = render({ heightCm: 178, inseamCm: 83 });
    expect(markup).toContain('fill="none"');
    expect(markup).toContain('stroke="#2E8BE6"');
    expect(markup).toContain('stroke-width="2.4"');
    expect(markup).toContain('stroke-linecap="round"');
    expect(markup).toContain('stroke-linejoin="round"');
    // No solid body / trouser fills at all.
    expect(markup).not.toContain('var(--c-soft)');
  });

  it('draws one continuous smooth body outline — no detached arm capsules', () => {
    const markup = render({ heightCm: 178, inseamCm: 83 });
    const [restBody] = bodyPaths(markup);
    expect(restBody).toBeTruthy();
    // Two rounded hands + two rounded feet belong to the same closed contour.
    expect(restBody.match(/ A /g)?.length).toBe(4);
    expect(restBody.endsWith('Z')).toBe(true);
    expect(markup).not.toContain('silhouette-arm');
  });

  it('keeps the horizontal proportions fixed while the height slider moves', () => {
    const short = render({ heightCm: 150, inseamCm: 70 });
    const tall = render({ heightCm: 205, inseamCm: 96 });
    // The hand sits at |x − center| ≈ 44.7 on every body height (no widening).
    expect(bodyPaths(short)[0]).toContain('164.7 ');
    expect(bodyPaths(tall)[0]).toContain('164.7 ');
    expect(bodyPaths(short)[0]).not.toBe(bodyPaths(tall)[0]);
  });

  it('wears the vented road helmet with the bare r=11 head by default', () => {
    const markup = render({ heightCm: 178, inseamCm: 83 });
    expect(markup).toContain('data-helmet="road"');
    expect(markup).toContain('r="11"');
    // Four oval vent cutouts plus the two thin chin-strap lines.
    expect(helmetGroup(markup).match(/stroke-width="1\.4"/g)?.length).toBe(4);
    expect(helmetGroup(markup).match(/stroke-width="1\.5"/g)?.length).toBe(2);
  });

  it('treats gravel exactly like the vented road helmet', () => {
    const road = render({ heightCm: 178, inseamCm: 83, discipline: 'road' });
    const gravel = render({ heightCm: 178, inseamCm: 83, discipline: 'gravel' });
    expect(gravel).toContain('data-helmet="gravel"');
    expect(gravel.replace('data-helmet="gravel"', '')).toBe(
      road.replace('data-helmet="road"', ''),
    );
  });

  it('wears the closed full-face MTB helmet instead of the bare head', () => {
    const markup = render({ heightCm: 178, inseamCm: 83, discipline: 'mtb' });
    expect(markup).toContain('data-helmet="mtb"');
    // The shell replaces the head circle: 4 brow vents + the chin-bar cutout.
    expect(markup).not.toContain('r="11"');
    expect(helmetGroup(markup).match(/stroke-width="1\.4"/g)?.length).toBe(5);
    expect(helmetGroup(markup).match(/stroke-width="1\.5"/g)?.length).toBe(1);
  });

  it('keeps the arms hanging in the resting pose by default (no T-pose badge)', () => {
    const markup = render({ heightCm: 178, inseamCm: 83, armSpanCm: 186 });
    expect(markup).not.toContain('↔');
    expect(markup).toContain('class="silhouette-pose" style="opacity:1"');
    expect(markup).toContain('class="silhouette-pose" style="opacity:0"');
  });

  it('morphs the arms into a horizontal T-pose with a span badge while dragging', () => {
    const markup = render({ heightCm: 178, inseamCm: 83, armSpanCm: 186, tPose: true });
    expect(markup).toContain('↔');
    expect(markup).toContain('186 см');
    expect(markup).toContain('class="silhouette-pose" style="opacity:0"');
    expect(markup).toContain('class="silhouette-pose" style="opacity:1"');
    // The T-pose contour reaches the half arm span on both sides of the 240 canvas.
    expect(bodyPaths(markup)[1]).toContain('196 ');
    expect(bodyPaths(markup)[1]).toContain('44 ');
  });

  it('needs both the drag and a known span for the T-pose', () => {
    const withoutDrag = render({ heightCm: 178, inseamCm: 83, armSpanCm: 186, tPose: false });
    expect(withoutDrag).not.toContain('↔');
    const withoutSpan = render({ heightCm: 178, inseamCm: 83, tPose: true });
    expect(withoutSpan).not.toContain('↔');
  });

  it('renders large horizontal dimension pills', () => {
    const markup = render({ heightCm: 178, inseamCm: 83 });
    expect(markup).toContain('>83 см</text>');
    expect(markup).toContain('>178 см</text>');
    expect(markup).toContain('font-size="12"');
    expect(markup).toContain('height="22"');
    expect(markup).toContain('rx="6"');
    expect(markup).toContain('fill="var(--c-card)"');
  });

  it('keeps the dashed inseam axis on the left and the solid height axis on the right', () => {
    const markup = render({ heightCm: 178, inseamCm: 83 });
    expect(markup).toContain('class="dim-inseam"');
    expect(markup).toContain('class="dim-height"');
    // Both axes end on the ground with a crisp arrowhead.
    expect(markup.match(/fill="#2E8BE6" stroke="none"/g)?.length ?? 0).toBeGreaterThanOrEqual(2);
  });

  it('rescales the figure with the height slider', () => {
    const short = render({ heightCm: 150, inseamCm: 70 });
    const tall = render({ heightCm: 205, inseamCm: 96 });
    // A taller rider starts higher on the canvas (smaller crown Y).
    expect(dimY(tall, 'dim-height')).toBeLessThan(dimY(short, 'dim-height'));
  });

  it('moves the crotch line with the inseam slider', () => {
    const shortLegs = render({ heightCm: 178, inseamCm: 76 });
    const longLegs = render({ heightCm: 178, inseamCm: 92 });
    expect(dimY(longLegs, 'dim-inseam')).toBeLessThan(dimY(shortLegs, 'dim-inseam'));
  });
});

