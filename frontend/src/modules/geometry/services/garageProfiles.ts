/**
 * Garage profiles: up to 3 body profiles persisted in `localStorage`.
 *
 * Only anthropometry is stored (no Telegram ids, no names of real people — the
 * profile titles are fixed). Every read is defensive: a corrupted or trimmed
 * payload degrades to an empty garage instead of a broken screen.
 */
import type { RiderProfile } from '../types/geometry.types';

/** The garage always keeps at most three profiles. */
export const MAX_GARAGE_PROFILES = 3;

/** Versioned key so a future shape change can be migrated. */
export const GARAGE_STORAGE_KEY = 'bikesize.garage.v1';

/** Fixed titles: `Мой профиль`, `Профиль 2`, `Профиль 3`. */
export const DEFAULT_PROFILE_NAMES = ['Мой профиль', 'Профиль 2', 'Профиль 3'] as const;

export interface GarageProfile {
  id: string;
  name: string;
  profile: RiderProfile;
  savedAt: number;
}

/** Minimal runtime guard for one stored profile. */
function isGarageProfile(value: unknown): value is GarageProfile {
  if (typeof value !== 'object' || value === null) return false;
  const item = value as Partial<GarageProfile>;
  const profile = item.profile as Partial<RiderProfile> | undefined;
  return (
    typeof item.id === 'string' &&
    typeof item.name === 'string' &&
    typeof profile === 'object' &&
    profile !== null &&
    typeof profile.heightCm === 'number' &&
    typeof profile.inseamCm === 'number' &&
    typeof profile.discipline === 'string'
  );
}

/** Reads the saved profiles (never throws). */
export function loadGarageProfiles(): GarageProfile[] {
  try {
    const raw = window.localStorage.getItem(GARAGE_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isGarageProfile).slice(0, MAX_GARAGE_PROFILES);
  } catch {
    return [];
  }
}

/** Persists the list; a disabled storage (private mode) is a silent no-op. */
export function persistGarageProfiles(profiles: GarageProfile[]): void {
  try {
    window.localStorage.setItem(
      GARAGE_STORAGE_KEY,
      JSON.stringify(profiles.slice(0, MAX_GARAGE_PROFILES)),
    );
  } catch {
    /* storage disabled — the garage still works for this session */
  }
}

/** First unused fixed title. */
export function nextProfileName(profiles: GarageProfile[]): string {
  const used = new Set(profiles.map((item) => item.name));
  return DEFAULT_PROFILE_NAMES.find((name) => !used.has(name)) ?? DEFAULT_PROFILE_NAMES[0];
}

/** Stable-enough id for a locally stored profile. */
function createProfileId(): string {
  return `garage-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Saves `profile` as a new garage slot under `name` (defaults to the first free
 * fixed title). Once the garage is full the oldest profile is replaced, so one
 * tap always produces a visible result.
 */
export function upsertGarageProfile(
  profiles: GarageProfile[],
  profile: RiderProfile,
  name?: string,
): GarageProfile[] {
  const next: GarageProfile = {
    id: createProfileId(),
    name: (name ?? '').trim() || nextProfileName(profiles),
    profile: { ...profile },
    savedAt: Date.now(),
  };
  if (profiles.length < MAX_GARAGE_PROFILES) {
    return [...profiles, next];
  }
  const [, ...rest] = [...profiles].sort((a, b) => a.savedAt - b.savedAt);
  return [...rest, next];
}

/** Drops one profile from the garage. */
export function removeGarageProfile(profiles: GarageProfile[], id: string): GarageProfile[] {
  return profiles.filter((item) => item.id !== id);
}
