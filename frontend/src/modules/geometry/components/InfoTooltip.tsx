import { useEffect, useId, useRef, useState } from 'react';

export interface InfoTooltipProps {
  /** Title of the popover, e.g. `Стэк (Stack)`. */
  title: string;
  /** Plain-Russian explanation. */
  text: string;
  /** Accessible label of the `ⓘ` trigger. */
  label: string;
  /** Which edge of the trigger the card is aligned to (default `start`). */
  align?: 'start' | 'center' | 'end';
}

/**
 * Subtle `ⓘ` trigger with a compact, dismissible explanation card.
 *
 * The card is rendered on demand only (no hidden text in the DOM) and toggles by
 * tapping the icon again or the `✕` button. `stopPropagation` keeps a click
 * inside a bottom sheet from closing the sheet itself. While the card is open a
 * global `pointerdown` (outside tap) and `Escape` listener close it immediately.
 */
export function InfoTooltip({ title, text, label, align = 'start' }: InfoTooltipProps) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const rootRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: PointerEvent) => {
      // The trigger + the card share one root: tapping them keeps the card open.
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <span ref={rootRef} className="relative inline-flex shrink-0">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={(event) => {
          event.stopPropagation();
          setOpen((prev) => !prev);
        }}
        className="flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold leading-none text-muted ring-1 ring-line active:opacity-70"
      >
        ⓘ
      </button>

      {open ? (
        <div
          id={id}
          role="dialog"
          aria-label={title}
          className={`absolute top-5 z-20 w-44 space-y-1 rounded-xl bg-card p-2 text-left shadow-lg ring-1 ring-accent ${
            align === 'end' ? 'right-0' : align === 'center' ? 'left-1/2 -translate-x-1/2' : 'left-0'
          }`}
        >
          <div className="flex items-start justify-between gap-1">
            <p className="text-[10px] font-bold uppercase tracking-wide text-accent">{title}</p>
            <button
              type="button"
              aria-label="Закрыть подсказку"
              onClick={(event) => {
                event.stopPropagation();
                setOpen(false);
              }}
              className="text-[10px] font-bold leading-none text-muted active:opacity-70"
            >
              ✕
            </button>
          </div>
          <p className="text-[10px] leading-snug text-ink">{text}</p>
        </div>
      ) : null}
    </span>
  );
}

export default InfoTooltip;
