import { useMemo, useState } from 'react';
import type { CatalogFrame } from '../types/geometry.types';
import { ARCHIVE_BADGE_LABEL, formatFrameTitle, isArchiveFrame } from '../math/frameMarket';
import { DISCIPLINE_SENTENCE } from '../math/fitTerms';

export interface FrameSearchSelectProps {
  label: string;
  /** Colour code of the overlay: bike A is blue, bike B is orange. */
  accent: 'blue' | 'orange';
  frames: CatalogFrame[];
  value: string;
  onChange: (id: string) => void;
}

/** Rows rendered at once; the search input narrows the 50+ frame catalog. */
const MAX_RESULTS = 40;

/**
 * Searchable frame selector (button + search input + result list).
 *
 * Replaces the old horizontal button strip: the catalog keeps growing, so the
 * model year is part of every title and archive frames carry the neutral badge.
 */
export function FrameSearchSelect({
  label,
  accent,
  frames,
  value,
  onChange,
}: FrameSearchSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const selected = frames.find((frame) => frame.id === value) ?? null;

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = needle
      ? frames.filter((frame) =>
          `${formatFrameTitle(frame)} ${frame.sizeLabel} ${frame.discipline}`
            .toLowerCase()
            .includes(needle),
        )
      : frames;
    return list.slice(0, MAX_RESULTS);
  }, [frames, query]);

  const dotClass = accent === 'orange' ? 'bg-orange-500' : 'bg-accent';

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1.5 px-1">
        <span className={`h-2 w-2 rounded-full ${dotClass}`} />
        <span className="text-[10px] font-semibold uppercase tracking-wide text-muted">{label}</span>
      </div>

      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 rounded-xl bg-soft px-3 py-2 text-left ring-1 ring-line"
      >
        <span className="truncate text-[11px] font-semibold text-ink">
          {selected ? `${formatFrameTitle(selected)} · ${selected.sizeLabel}` : 'Выберите раму'}
        </span>
        <span className="shrink-0 text-[10px] text-muted">{open ? '▲' : '▼'}</span>
      </button>

      {open ? (
        <div className="space-y-2 rounded-xl bg-card p-2 ring-1 ring-line">
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Поиск: бренд, модель, год"
            aria-label={`Поиск рамы: ${label}`}
            className="ym-hide-content w-full rounded-lg bg-soft px-2.5 py-1.5 text-[11px] text-ink ring-1 ring-line outline-none placeholder:text-muted"
          />
          <ul className="max-h-56 space-y-1 overflow-y-auto">
            {filtered.length === 0 ? (
              <li className="px-2 py-1 text-[10px] text-muted">Ничего не найдено</li>
            ) : (
              filtered.map((frame) => (
                <li key={frame.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(frame.id);
                      setOpen(false);
                      setQuery('');
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-[11px] ring-1 ${
                      frame.id === value
                        ? 'bg-soft text-accent ring-accent'
                        : 'text-ink ring-transparent active:bg-soft'
                    }`}
                  >
                    <span className="truncate">
                      {formatFrameTitle(frame)}
                      <span className="text-muted">
                        {' '}
                        · {frame.sizeLabel} · {DISCIPLINE_SENTENCE[frame.discipline]}
                      </span>
                    </span>
                    {isArchiveFrame(frame) ? (
                      <span className="shrink-0 text-[9px] text-muted">{ARCHIVE_BADGE_LABEL}</span>
                    ) : null}
                  </button>
                </li>
              ))
            )}
          </ul>
          {frames.length > MAX_RESULTS ? (
            <p className="px-1 text-[9px] leading-snug text-muted">
              Показаны первые {MAX_RESULTS} из {frames.length} рам — уточните поиск
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export default FrameSearchSelect;
