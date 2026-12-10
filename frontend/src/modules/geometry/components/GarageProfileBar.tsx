import { useState } from 'react';
import type { RiderProfile } from '../types/geometry.types';
import {
  loadGarageProfiles,
  nextProfileName,
  persistGarageProfiles,
  removeGarageProfile,
  upsertGarageProfile,
  type GarageProfile,
} from '../services/garageProfiles';

export interface GarageProfileBarProps {
  profile: RiderProfile;
  onApply: (profile: RiderProfile) => void;
}

/**
 * Smart mini-garage: one compact horizontal bar (`localStorage`, max 3).
 *
 * With a single saved profile (or none) the bar shows the static `Мой профиль`
 * label; from two profiles on, the left side becomes a compact dropdown. The
 * `+ Сохранить` button always stays on the right, and extra profiles get a
 * small `×`. Saving asks for a name defaulting to `Профиль 2` / `Профиль 3`.
 */
export function GarageProfileBar({ profile, onApply }: GarageProfileBarProps) {
  const [profiles, setProfiles] = useState<GarageProfile[]>(() => loadGarageProfiles());
  const [activeId, setActiveId] = useState<string | null>(null);

  const activeIndex = Math.max(
    0,
    profiles.findIndex((item) => item.id === activeId),
  );
  const canDelete = profiles.length > 1 && activeIndex > 0;

  const commit = (next: GarageProfile[], selectId: string | null) => {
    setProfiles(next);
    persistGarageProfiles(next);
    setActiveId(selectId);
  };

  const save = () => {
    const suggested = profiles.length === 0 ? 'Мой профиль' : nextProfileName(profiles);
    const typed = window.prompt('Название профиля', suggested);
    if (typed === null) return;
    const next = upsertGarageProfile(profiles, profile, typed);
    commit(next, next[next.length - 1]?.id ?? null);
  };

  const apply = (id: string) => {
    const item = profiles.find((entry) => entry.id === id);
    if (!item) return;
    setActiveId(item.id);
    onApply(item.profile);
  };

  const remove = () => {
    const item = profiles[activeIndex];
    if (!item) return;
    const next = removeGarageProfile(profiles, item.id);
    commit(next, next[0]?.id ?? null);
  };

  return (
    <section className="flex items-center gap-1.5 rounded-xl bg-card px-2.5 py-2 ring-1 ring-line">
      {profiles.length > 1 ? (
        <select
          aria-label="Профиль гаража"
          value={profiles[activeIndex]?.id ?? ''}
          onChange={(event) => apply(event.target.value)}
          className="min-w-0 flex-1 rounded-lg bg-soft px-2 py-1.5 text-[11px] font-semibold text-ink ring-1 ring-line"
        >
          {profiles.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name} · {Math.round(item.profile.heightCm)}/{item.profile.inseamCm}
            </option>
          ))}
        </select>
      ) : (
        <span className="min-w-0 flex-1 truncate px-1 text-[11px] font-semibold text-ink">
          {profiles[0]?.name ?? 'Мой профиль'}
        </span>
      )}

      {canDelete ? (
        <button
          type="button"
          onClick={remove}
          aria-label="Удалить профиль"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-soft text-[11px] font-bold text-muted ring-1 ring-line"
        >
          ×
        </button>
      ) : null}

      <button
        type="button"
        onClick={save}
        className="shrink-0 rounded-lg bg-accent px-2.5 py-1.5 text-[11px] font-semibold text-white active:opacity-80"
      >
        + Сохранить
      </button>
    </section>
  );
}

export default GarageProfileBar;
