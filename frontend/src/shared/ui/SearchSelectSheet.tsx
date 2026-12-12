import { useEffect, useMemo, useRef, useState } from 'react';
import type { SearchableOption } from './SearchableSelect';

export interface SearchSelectSheetProps {
  label: string;
  value: string | null;
  options: readonly SearchableOption[];
  onSelect: (id: string) => void;
  onCancel: () => void;
  searchPlaceholder?: string;
  /** Rows rendered at once; the search input narrows the rest. */
  maxResults?: number;
  maxHeight?: number;
}

export const SEARCH_MAX_RESULTS = 60;
const MIN_SHEET_HEIGHT = 160;

/** Case-insensitive filter over both the label and the muted hint. */
export function filterOptions(
  options: readonly SearchableOption[],
  query: string,
  maxResults: number = SEARCH_MAX_RESULTS,
): SearchableOption[] {
  const needle = query.trim().toLowerCase();
  const list = needle
    ? options.filter((option) =>
        `${option.label} ${option.hint ?? ''}`.toLowerCase().includes(needle),
      )
    : options;
  return list.slice(0, maxResults);
}

/** Sheet budget: the visible viewport (keyboard aware) minus the 8 px margins. */
export function searchSheetMaxHeight(viewportHeight?: number | null): number | undefined {
  if (typeof viewportHeight !== 'number' || !Number.isFinite(viewportHeight) || viewportHeight <= 0) {
    return undefined;
  }
  return Math.max(MIN_SHEET_HEIGHT, Math.round(viewportHeight - 16));
}

/**
 * Top-anchored search sheet body: an always-empty auto-focused input, a `×`
 * clear button, «Отмена» (closes without touching the current selection) and the
 * scrollable filtered list. Pinned to `top-2` and rendered through a portal by
 * `SearchSelectModal`, so the mobile keyboard never hides it.
 */
export function SearchSelectSheet({
  label,
  value,
  options,
  onSelect,
  onCancel,
  searchPlaceholder = 'Поиск',
  maxResults = SEARCH_MAX_RESULTS,
  maxHeight,
}: SearchSelectSheetProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const filtered = useMemo(
    () => filterOptions(options, query, maxResults),
    [options, query, maxResults],
  );

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Поиск: ${label}`}
      data-search-modal="true"
      style={{ maxHeight }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') onCancel();
      }}
      className="fixed inset-x-2 top-2 z-[70] flex flex-col gap-2 overflow-hidden rounded-2xl border border-line bg-card p-2.5 text-ink shadow-2xl backdrop-blur-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="px-1 text-[10px] font-semibold uppercase tracking-wide text-muted">{label}</p>
        <button
          type="button"
          data-search-action="cancel"
          onClick={onCancel}
          className="rounded-full bg-soft px-2.5 py-1 text-[10px] font-semibold text-muted ring-1 ring-line active:opacity-80"
        >
          Отмена
        </button>
      </div>

      <div className="relative">
        <input
          ref={inputRef}
          autoFocus
          data-search-input="true"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={searchPlaceholder}
          aria-label={`${label}: ${searchPlaceholder}`}
          className="ym-hide-content w-full rounded-xl bg-soft px-3 py-2 pr-9 text-[12px] text-ink outline-none ring-1 ring-line placeholder:text-muted"
        />
        {query.length > 0 ? (
          <button
            type="button"
            data-search-action="clear"
            aria-label="Очистить поиск"
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
            className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[15px] leading-none text-muted active:bg-card"
          >
            ×
          </button>
        ) : null}
      </div>

      <ul data-search-list="true" className="min-h-[72px] flex-1 space-y-1 overflow-y-auto">
        {filtered.length === 0 ? (
          <li className="px-2 py-1 text-[10px] text-muted">Ничего не найдено</li>
        ) : (
          filtered.map((option) => {
            const active = option.id === value;
            return (
              <li key={option.id}>
                <button
                  type="button"
                  aria-pressed={active}
                  data-search-option={option.id}
                  onClick={() => onSelect(option.id)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-[11px] ring-1 ${
                    active
                      ? 'bg-soft text-accent ring-accent'
                      : 'text-ink ring-transparent active:bg-soft'
                  }`}
                >
                  <span className="truncate">{option.label}</span>
                  {option.hint ? (
                    <span className="shrink-0 text-[9px] text-muted">{option.hint}</span>
                  ) : null}
                </button>
              </li>
            );
          })
        )}
      </ul>
    </div>
  );
}

export default SearchSelectSheet;
