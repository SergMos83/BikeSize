import { useMemo, useRef, useState } from 'react';

/** One row of a searchable dropdown. */
export interface SearchableOption {
  id: string;
  label: string;
  /** Muted right-side hint (`S / 51`, «Архив»…). */
  hint?: string;
}

export interface SearchableSelectProps {
  label: string;
  value: string | null;
  options: readonly SearchableOption[];
  onChange: (id: string) => void;
  /** Copy of the closed button when nothing is selected yet. */
  placeholder?: string;
  searchPlaceholder?: string;
  /** Rows rendered at once; the search input narrows the rest. */
  maxResults?: number;
  disabled?: boolean;
}

const DEFAULT_MAX_RESULTS = 60;

/**
 * Searchable dropdown (button → search input → filtered list).
 *
 * The 525-frame catalog is far too large for a native `<select>` on mobile and
 * clips long `Модель (год)` titles, so every picker in the app uses this atom:
 * a compact closed button plus an in-flow searchable list.
 */
export function SearchableSelect({
  label,
  value,
  options,
  onChange,
  placeholder = 'Не выбрано',
  searchPlaceholder = 'Поиск',
  maxResults = DEFAULT_MAX_RESULTS,
  disabled = false,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const selected = options.find((option) => option.id === value) ?? null;

  const clearQuery = () => {
    setQuery('');
    inputRef.current?.focus();
  };

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = needle
      ? options.filter((option) =>
          `${option.label} ${option.hint ?? ''}`.toLowerCase().includes(needle),
        )
      : options;
    return list.slice(0, maxResults);
  }, [options, query, maxResults]);

  return (
    <div className="space-y-1">
      <p className="px-1 text-[9px] font-semibold uppercase tracking-wide text-muted">{label}</p>

      <button
        type="button"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 rounded-xl bg-soft px-3 py-2 text-left ring-1 ring-line disabled:opacity-50"
      >
        <span className={`truncate text-[11px] font-semibold ${selected ? 'text-ink' : 'text-muted'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <span className="shrink-0 text-[10px] text-muted">{open ? '▲' : '▼'}</span>
      </button>

      {open ? (
        <div className="space-y-2 rounded-xl bg-card p-2 ring-1 ring-line">
          <div className="relative">
            <input
              ref={inputRef}
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onFocus={(event) => event.currentTarget.select()}
              placeholder={searchPlaceholder}
              aria-label={`${label}: ${searchPlaceholder}`}
              className="ym-hide-content w-full rounded-lg bg-soft px-2.5 py-1.5 pr-8 text-[11px] text-ink outline-none ring-1 ring-line placeholder:text-muted"
            />
            {query.length > 0 ? (
              <button
                type="button"
                onClick={clearQuery}
                aria-label="Очистить поиск"
                className="absolute right-1 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-[13px] leading-none text-muted active:bg-card"
              >
                ×
              </button>
            ) : null}
          </div>
          <ul className="max-h-[45dvh] space-y-1 overflow-y-auto">
            {filtered.length === 0 ? (
              <li className="px-2 py-1 text-[10px] text-muted">Ничего не найдено</li>
            ) : (
              filtered.map((option) => {
                const active = option.id === value;
                return (
                  <li key={option.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange(option.id);
                        setOpen(false);
                        setQuery('');
                      }}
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
      ) : null}
    </div>
  );
}

export default SearchableSelect;
