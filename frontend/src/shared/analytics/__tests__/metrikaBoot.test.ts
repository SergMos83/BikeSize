import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TAG_SOURCES, loadMetrikaTag, resetMetrikaForTests } from '../metrika';

/** Minimal `<script>` stand-in recorded by the fake `document`. */
interface FakeScript {
  src: string;
  async: boolean;
  dataset: Record<string, string>;
  onload?: () => void;
  onerror?: () => void;
  remove: () => void;
}

/** Installs a fake DOM and returns every injected script, in order. */
function stubDocument(): FakeScript[] {
  const scripts: FakeScript[] = [];
  vi.stubGlobal('document', {
    referrer: '',
    head: { appendChild: (el: FakeScript) => el },
    createElement: () => {
      const el: FakeScript = {
        src: '',
        async: false,
        dataset: {},
        remove: () => {
          const index = scripts.indexOf(el);
          if (index >= 0) scripts.splice(index, 1);
        },
      };
      scripts.push(el);
      return el;
    },
  });
  return scripts;
}

/** Installs a fake `window` whose `ym` is a spy. */
function stubWindow() {
  const ym = vi.fn();
  vi.stubGlobal('window', {
    ym,
    location: { origin: 'https://velogarage.example', pathname: '/mini/', search: '', hash: '' },
    history: { replaceState: vi.fn() },
  });
  return ym;
}

beforeEach(() => {
  resetMetrikaForTests();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('loadMetrikaTag', () => {
  it('loads the primary host first and the jsDelivr mirror on error', () => {
    const scripts = stubDocument();
    stubWindow();

    loadMetrikaTag(98765432);
    expect(scripts).toHaveLength(1);
    expect(scripts[0].src).toBe(TAG_SOURCES[0]);
    expect(scripts[0].dataset.bikesizeYm).toBe('98765432');

    scripts[0].onerror?.();
    expect(scripts).toHaveLength(1);
    expect(scripts[0].src).toBe(TAG_SOURCES[1]);
  });

  it('initializes the counter with defer: true after the tag loads', () => {
    const scripts = stubDocument();
    const ym = stubWindow();
    const onReady = vi.fn();

    loadMetrikaTag(98765432, onReady);
    scripts[0].onload?.();

    expect(ym).toHaveBeenCalledTimes(1);
    expect(ym).toHaveBeenCalledWith(98765432, 'init', {
      defer: true,
      clickmap: true,
      trackLinks: true,
      accurateTrackBounce: true,
      url: 'https://velogarage.example/mini/',
      referrer: undefined,
    });
    expect(onReady).toHaveBeenCalledTimes(1);
  });

  it('gives up silently when every mirror is blocked', () => {
    const scripts = stubDocument();
    stubWindow();

    expect(() => {
      loadMetrikaTag(98765432);
      scripts[0].onerror?.();
      scripts[0].onerror?.();
    }).not.toThrow();
    expect(scripts).toHaveLength(0);
  });
});
