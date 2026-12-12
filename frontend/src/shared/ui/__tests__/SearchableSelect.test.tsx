import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import SearchableSelect from '../SearchableSelect';
import SearchSelectModal, {
  SEARCH_MAX_RESULTS,
  SearchSelectSheet,
  filterOptions,
  searchSheetMaxHeight,
} from '../SearchSelectModal';

const OPTIONS = [
  { id: 'merida', label: 'Merida Big.Nine 500 (2026)', hint: 'M' },
  { id: 'giant', label: 'Giant Revolt Advanced (2025)', hint: 'Архив' },
  { id: 'format', label: 'Format 1414 (2026)', hint: 'L' },
];

const tag = (markup: string, attribute: string): string => {
  const match = new RegExp(`<button[^>]*${attribute}[^>]*>`).exec(markup);
  return match ? match[0] : '';
};

describe('SearchableSelect — closed field', () => {
  it('shows the current selection on the closed button and keeps the sheet closed', () => {
    const markup = renderToStaticMarkup(
      <SearchableSelect label="Бренд" value="giant" options={OPTIONS} onChange={() => undefined} />,
    );
    expect(markup).toContain('Giant Revolt Advanced (2025)');
    expect(markup).toContain('aria-expanded="false"');
    expect(markup).not.toContain('data-search-modal');
    expect(markup).not.toContain('data-search-input');
  });

  it('falls back to the placeholder when nothing is selected', () => {
    const markup = renderToStaticMarkup(
      <SearchableSelect
        label="Модель (год)"
        value={null}
        options={OPTIONS}
        onChange={() => undefined}
        placeholder="Выберите модель"
      />,
    );
    expect(markup).toContain('Выберите модель');
  });

  it('renders no portal markup server-side while the modal is closed', () => {
    const markup = renderToStaticMarkup(
      <SearchSelectModal
        open={false}
        label="Бренд"
        value={null}
        options={OPTIONS}
        onSelect={() => undefined}
        onClose={() => undefined}
      />,
    );
    expect(markup).toBe('');
  });
});

describe('SearchSelectSheet — top-anchored search modal', () => {
  it('opens with an empty auto-focused input and the «Отмена» action', () => {
    const markup = renderToStaticMarkup(
      <SearchSelectSheet
        label="Бренд"
        value="merida"
        options={OPTIONS}
        onSelect={() => undefined}
        onCancel={() => undefined}
      />,
    );
    // The old brand name is never pre-filled: the user types immediately.
    expect(markup).toContain('data-search-input="true"');
    expect(markup).toContain('value=""');
    expect(markup).toContain('autofocus=""');
    expect(markup).toContain('Отмена');
    expect(markup).toContain('data-search-action="cancel"');
    expect(markup).toContain('top-2');
    expect(markup).toContain('bg-card');
    // No clear button until the user types.
    expect(markup).not.toContain('data-search-action="clear"');
  });

  it('keeps the previous selection highlighted while the empty query is shown', () => {
    const markup = renderToStaticMarkup(
      <SearchSelectSheet
        label="Модель (год)"
        value="giant"
        options={OPTIONS}
        onSelect={() => undefined}
        onCancel={() => undefined}
      />,
    );
    expect(tag(markup, 'data-search-option="giant"')).toContain('aria-pressed="true"');
    expect(tag(markup, 'data-search-option="merida"')).toContain('aria-pressed="false"');
    expect(tag(markup, 'data-search-option="format"')).toContain('aria-pressed="false"');
  });

  it('renders every option as a selectable row with its hint', () => {
    const markup = renderToStaticMarkup(
      <SearchSelectSheet
        label="Бренд"
        value={null}
        options={OPTIONS}
        onSelect={() => undefined}
        onCancel={() => undefined}
      />,
    );
    for (const option of OPTIONS) {
      expect(markup).toContain(`data-search-option="${option.id}"`);
      expect(markup).toContain(option.label);
    }
    expect(markup).toContain('Архив');
  });
});

describe('filterOptions — query narrowing', () => {
  it('filters case-insensitively by label and by hint', () => {
    expect(filterOptions(OPTIONS, 'revolt').map((option) => option.id)).toEqual(['giant']);
    expect(filterOptions(OPTIONS, 'MERIDA').map((option) => option.id)).toEqual(['merida']);
    expect(filterOptions(OPTIONS, 'архив').map((option) => option.id)).toEqual(['giant']);
    expect(filterOptions(OPTIONS, '  ')).toHaveLength(3);
  });

  it('reports an empty result and respects the row budget', () => {
    expect(filterOptions(OPTIONS, 'нет такой рамы')).toEqual([]);
    expect(filterOptions(OPTIONS, '', 2).map((option) => option.id)).toEqual(['merida', 'giant']);
    expect(SEARCH_MAX_RESULTS).toBeGreaterThanOrEqual(60);
  });
});

describe('searchSheetMaxHeight — keyboard-aware budget', () => {
  it('tracks the visual viewport height and degrades safely', () => {
    expect(searchSheetMaxHeight(undefined)).toBeUndefined();
    expect(searchSheetMaxHeight(null)).toBeUndefined();
    expect(searchSheetMaxHeight(0)).toBeUndefined();
    expect(searchSheetMaxHeight(640)).toBe(624);
    // A very short visual viewport (keyboard open) still keeps a usable sheet.
    expect(searchSheetMaxHeight(180)).toBe(164);
  });
});
