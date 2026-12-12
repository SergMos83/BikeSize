import { useState } from 'react';
import SearchSelectModal from './SearchSelectModal';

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

/**
 * Searchable dropdown (closed field → top-anchored search sheet).
 *
 * The 1,600-frame catalog is far too large for a native `<select>` on mobile and
 * clips long `Модель (год)` titles. The list itself lives in
 * `SearchSelectModal`, which is pinned to the top of the viewport so the iOS /
 * Android keyboard never hides it; this atom only owns the closed field.
 */
export function SearchableSelect({
  label,
  value,
  options,
  onChange,
  placeholder = 'Не выбрано',
  searchPlaceholder = 'Поиск',
  maxResults,
  disabled = false,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.id === value) ?? null;

  return (
    <div className="space-y-1">
      <p className="px-1 text-[9px] font-semibold uppercase tracking-wide text-muted">{label}</p>

      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        disabled={disabled}
        onClick={() => setOpen(true)}
        className="flex w-full items-center justify-between gap-2 rounded-xl bg-soft px-3 py-2 text-left ring-1 ring-line disabled:opacity-50"
      >
        <span className={`truncate text-[11px] font-semibold ${selected ? 'text-ink' : 'text-muted'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <span className="shrink-0 text-[10px] text-muted">▼</span>
      </button>

      <SearchSelectModal
        open={open}
        label={label}
        value={value}
        options={options}
        searchPlaceholder={searchPlaceholder}
        maxResults={maxResults}
        onSelect={(id) => {
          onChange(id);
          setOpen(false);
        }}
        onClose={() => setOpen(false)}
      />
    </div>
  );
}

export default SearchableSelect;
