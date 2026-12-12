import type { FrameAlignment } from '../svg/frameAlignment';

export interface AlignmentToggleProps {
  value: FrameAlignment;
  onChange: (next: FrameAlignment) => void;
}

/** Compact 2-pill switcher of the overlay card header. */
const OPTIONS: readonly { id: FrameAlignment; label: string }[] = [
  { id: 'ground', label: 'По земле' },
  { id: 'bb', label: 'По каретке' },
];

/**
 * `По земле` | `По каретке` switcher.
 *
 * `ground` rests both tire bottoms on the shared ground line (real BB height),
 * `bb` pins both bottom brackets to `(0, 0)` (pure cockpit comparison).
 */
export function AlignmentToggle({ value, onChange }: AlignmentToggleProps) {
  return (
    <div
      role="group"
      aria-label="Выравнивание рам"
      className="flex shrink-0 items-center gap-0.5 rounded-full bg-soft p-0.5 ring-1 ring-line"
    >
      {OPTIONS.map((option) => {
        const active = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={active}
            data-alignment-option={option.id}
            onClick={() => {
              if (!active) onChange(option.id);
            }}
            className={`rounded-full px-2 py-1 text-[9px] font-bold leading-none transition ${
              active ? 'bg-accent text-white' : 'text-muted active:text-ink'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export default AlignmentToggle;
