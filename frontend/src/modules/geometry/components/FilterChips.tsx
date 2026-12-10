import { FRAME_FILTERS, type FrameFilter } from '../services/frameIndex';

export interface FilterChipsProps {
  value: FrameFilter;
  onChange: (next: FrameFilter) => void;
}

/**
 * Horizontally scrollable filter chips of the catalog card.
 *
 * The trailing `w-3` spacer plus the container `pr-3` keep the last chip («МТБ»)
 * fully visible on narrow mobile viewports instead of clipping it mid-letter.
 */
export function FilterChips({ value, onChange }: FilterChipsProps) {
  return (
    <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pr-3">
      {FRAME_FILTERS.map((filter) => {
        const active = filter.id === value;
        return (
          <button
            key={filter.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(filter.id)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
              active
                ? 'bg-accent text-white'
                : 'bg-soft text-muted ring-1 ring-line active:text-ink'
            }`}
          >
            {filter.label}
          </button>
        );
      })}
      <span className="w-3 shrink-0" aria-hidden="true" />
    </div>
  );
}

export default FilterChips;
