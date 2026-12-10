import { useState } from 'react';
import type { RiderProfile } from '../types/geometry.types';
import {
  MAX_GARAGE_PROFILES,
  loadGarageProfiles,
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
 * Compact garage selector: up to three body profiles saved in `localStorage`,
 * switched with one tap. The active pill is highlighted; a cross deletes it.
 */
export function GarageProfileBar({ profile, onApply }: GarageProfileBarProps) {
  const [profiles, setProfiles] = useState<GarageProfile[]>(() => loadGarageProfiles());
  const [activeId, setActiveId] = useState<string | null>(null);

  const commit = (next: GarageProfile[]) => {
    setProfiles(next);
    persistGarageProfiles(next);
  };

  const save = () => {
    const next = upsertGarageProfile(profiles, profile);
    commit(next);
    setActiveId(next[next.length - 1]?.id ?? null);
  };

  const apply = (item: GarageProfile) => {
    setActiveId(item.id);
    onApply(item.profile);
  };

  const remove = (id: string) => {
    commit(removeGarageProfile(profiles, id));
    if (activeId === id) setActiveId(null);
  };

  return (
    <section className="space-y-1.5">
      <div className="flex items-center justify-between px-1">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Гараж</p>
        <p className="text-[10px] text-muted">
          {profiles.length}/{MAX_GARAGE_PROFILES}
        </p>
      </div>

      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
        {profiles.map((item) => {
          const active = item.id === activeId;
          return (
            <div
              key={item.id}
              className={`flex shrink-0 items-center rounded-full ring-1 ${
                active ? 'bg-accent text-white ring-accent' : 'bg-card text-ink ring-line'
              }`}
            >
              <button
                type="button"
                onClick={() => apply(item)}
                className="py-1.5 pl-3 pr-1 text-[11px] font-semibold"
              >
                {item.name} · {Math.round(item.profile.heightCm)}/{item.profile.inseamCm}
              </button>
              <button
                type="button"
                aria-label={`Удалить профиль ${item.name}`}
                onClick={() => remove(item.id)}
                className="px-1.5 py-1.5 text-[10px] opacity-70"
              >
                ✕
              </button>
            </div>
          );
        })}

        <button
          type="button"
          onClick={save}
          className="shrink-0 rounded-full border border-dashed border-line px-3 py-1.5 text-[11px] font-semibold text-accent active:opacity-80"
        >
          + Сохранить
        </button>
      </div>

      <p className="px-1 text-[10px] leading-snug text-muted">
        До 3 профилей: свои мерки, партнёра и друга — переключение одним касанием
      </p>
    </section>
  );
}

export default GarageProfileBar;
