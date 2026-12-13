import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MASCOT_PALETTE, SILHOUETTE_ACCENT } from '../../services/mascotPalette';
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
  const match = /<g data-helmet="[a-z]+"[^>]*>([\s\S]*?)<\/g>/.exec(markup);
  return match ? match[1] : '';
};

describe('RiderSilhouette — measurement card drawing', () => {
  it('paints the rider in the theme-aware blue + orange brand palette', () => {
    const markup = render({ heightCm: 178, inseamCm: 83 });
    expect(markup).toContain('data-mascot="cyclist"');
    // Body / head: theme-aware blue fill + royal-blue outline.
    expect(markup).toContain('fill="var(--c-rider-fill)"');
    expect(markup).toContain('stroke="var(--c-rider-stroke)"');
    // Helmet: signature orange shell with the deep navy details.
    expect(markup).toContain('fill="var(--c-helmet-fill)"');
    expect(markup).toContain('stroke="var(--c-helmet-line)"');
    expect(markup).toContain('stroke="var(--c-helmet-vent)"');
    expect(markup).toContain('stroke-width="2.4"');
    expect(markup).toContain('stroke-linecap="round"');
    expect(markup).toContain('stroke-linejoin="round"');
    // No legacy accent nor a solid trouser token survived the rebrand.
    expect(markup).not.toContain('#2E8BE6');
    expect(markup).not.toContain('var(--c-soft)');
  });

  it('routes every mascot colour through the theme-aware CSS tokens', () => {
    expect(MASCOT_PALETTE).toEqual({
      bodyFill: 'var(--c-rider-fill)',
      bodyStroke: 'var(--c-rider-stroke)',
      helmetFill: 'var(--c-helmet-fill)',
      helmetLine: 'var(--c-helmet-line)',
      helmetVent: 'var(--c-helmet-vent)',
    });
    expect(SILHOUETTE_ACCENT).toBe(MASCOT_PALETTE.bodyStroke);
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

  it('wears the minimal aerodynamic helmet with the bare r=11 head by default', () => {
    const markup = render({ heightCm: 178, inseamCm: 83 });
    expect(markup).toContain('data-helmet="road"');
    expect(markup).toContain('data-helmet-style="aero"');
    expect(markup).toContain('r="11"');
    // Four slim vents plus the two thin chin-strap lines.
    expect(helmetGroup(markup).match(/stroke-width="1\.4"/g)?.length).toBe(4);
    expect(helmetGroup(markup).match(/stroke-width="1\.5"/g)?.length).toBe(2);
    // The closed aero shell is its own filled path, not an outline-only dome.
    expect(helmetGroup(markup)).toContain('fill="var(--c-helmet-fill)"');
  });

  it('treats gravel exactly like the aero road helmet', () => {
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
    expect(markup).toContain('data-helmet-style="full-face"');
    // The shell replaces the head circle: 4 brow vents + the chin-bar cutout.
    expect(markup).not.toContain('r="11"');
    expect(helmetGroup(markup).match(/stroke-width="1\.4"/g)?.length).toBe(5);
    expect(helmetGroup(markup)).not.toContain('stroke-width="1.5"');
    // The goggle opening is a filled deep-navy visor on the orange shell.
    expect(helmetGroup(markup)).toContain('data-helmet-visor="true"');
  });

  it('keeps the aero shell and adds the urban visor line for city', () => {
    const markup = render({ heightCm: 178, inseamCm: 83, discipline: 'city' });
    expect(markup).toContain('data-helmet="city"');
    expect(markup).toContain('data-helmet-style="aero"');
    // Aero vents + chin straps plus the extra brow visor.
    expect(helmetGroup(markup).match(/stroke-width="1\.5"/g)?.length).toBe(3);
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
    // Both axes end on the ground with a crisp arrowhead in the brand blue.
    expect(
      markup.match(/fill="var\(--c-rider-stroke\)" stroke="none"/g)?.length ?? 0,
    ).toBeGreaterThanOrEqual(2);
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

