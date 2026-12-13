/**
 * Brand palette of the cyclist mascot (body-measurement card pictogram).
 *
 * VeloGarage (`@BikeApp_bot`) identity: the rider reads as deep royal blue and
 * the helmet stays signature orange in both themes. Every value is a CSS custom
 * property declared in `index.css` (`:root` = dark default, `html.theme-light` =
 * light), so switching the theme repaints the SVG immediately — no React
 * re-render and no per-component colour branching.
 */
export const MASCOT_PALETTE = {
  /** Body / head silhouette fill (slate blue in the dark, royal blue in the light theme). */
  bodyFill: 'var(--c-rider-fill)',
  /** Outline of the body plus every dimension axis, arrow and pill. */
  bodyStroke: 'var(--c-rider-stroke)',
  /** Helmet shell fill — the constant orange brand anchor. */
  helmetFill: 'var(--c-helmet-fill)',
  /** Helmet shell outline. */
  helmetLine: 'var(--c-helmet-line)',
  /** Vent slots, goggles, chin straps (deep navy on the orange shell). */
  helmetVent: 'var(--c-helmet-vent)',
} as const;

/** Outline accent shared by the pictogram and its dimension callouts. */
export const SILHOUETTE_ACCENT = MASCOT_PALETTE.bodyStroke;
