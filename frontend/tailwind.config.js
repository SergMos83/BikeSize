import plugin from 'tailwindcss/plugin';

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        /** Theme tokens (switched by the `theme-light` class on <html>). */
        app: 'var(--c-bg)',
        card: 'var(--c-card)',
        soft: 'var(--c-soft)',
        line: 'var(--c-border)',
        ink: 'var(--c-ink)',
        muted: 'var(--c-muted)',
        /** Fixed brand accent of UI v2. */
        accent: '#2E8BE6',
        /** Folder-tab outline (high contrast in both themes). */
        tab: 'var(--c-tab-border)',
        /** Recessed tab-bar track behind the folder tabs. */
        track: 'var(--c-tab-track)',
      },
    },
  },
  plugins: [
    /**
     * `light:` applies only while `<html class="theme-light">` is active.
     * Dark is the default palette, so a light-only tweak needs this variant.
     */
    plugin(({ addVariant }) => addVariant('light', 'html.theme-light &')),
  ],
};
