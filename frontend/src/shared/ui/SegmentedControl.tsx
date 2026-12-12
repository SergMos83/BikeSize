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
  /**
   * Per-option active colours (traffic-light posture control).
   * Missing entries fall back to the neutral card pill.
   */
  tones?: Partial<Record<T, string>>;
}

/**
 * Merged full-width pill switcher used for discipline, mode and posture.
 *
 * Segments share one rounded container and sit flush against each other (no
 * gaps), so the group reads as a single control. Columns are computed from the
 * option count, so the same atom fits 2 / 3 / 4 choices without extra classes.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = 'md',
  tones,
}: SegmentedControlProps<T>) {
  // Four disciplines must stay on one line inside a 360 px viewport, so the
  // medium control tightens its horizontal padding / font for 4+ segments.
  const dense = options.length >= 4;
  const pad =
    size === 'sm'
      ? 'px-2 py-1.5 text-[11px]'
      : dense
        ? 'px-1 py-2 text-[11px]'
        : 'px-2 py-2 text-xs';
  const neutralActive = 'bg-card text-ink shadow-sm ring-1 ring-line';
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex w-full items-stretch overflow-hidden rounded-xl bg-soft p-1 ring-1 ring-line"
    >
      {options.map((option) => {
        const active = option.id === value;
        const activeClass = (tones?.[option.id] ?? neutralActive).trim();
        return (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.id)}
            className={`flex-1 rounded-lg text-center font-semibold leading-tight transition ${pad} ${
              active ? activeClass : 'text-muted active:text-ink'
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
