/** One option of a segmented control. */
export interface SegmentedOption<T extends string> {
  id: T;
  label: string;
}

export interface SegmentedControlProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (next: T) => void;
  /** Accessible name of the group. */
  ariaLabel: string;
  /** `sm` for the compact in-card switches. */
  size?: 'sm' | 'md';
}

/**
 * Pill-style single-choice switcher used for discipline, mode, posture and the
 * two top-level tabs. Columns are computed from the option count, so the same
 * atom fits 2 / 3 / 4 choices without extra classes.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = 'md',
}: SegmentedControlProps<T>) {
  const pad = size === 'sm' ? 'px-2 py-1 text-[11px]' : 'px-2 py-2 text-xs';
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="grid gap-1 rounded-xl bg-soft p-1 ring-1 ring-line"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((option) => {
        const active = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.id)}
            className={`rounded-lg font-semibold transition ${pad} ${
              active ? 'bg-card text-ink shadow-sm ring-1 ring-line' : 'text-muted active:text-ink'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export default SegmentedControl;
