/**
 * Compare-tab slot state that survives tab switches.
 *
 * The «База и сравнение» tab is unmounted while the rider is on «Подбор
 * размера», so both slot selections, the contour checkboxes and the active slot
 * live in `App` and are mirrored into `sessionStorage`.
 */
export type CompareSlotId = 'blue' | 'orange';

export interface CompareSlots {
  /** Frame id (`brand + model + size`) of the blue slot. */
  blueId: string | null;
  /** Frame id of the orange slot. */
  orangeId: string | null;
  /** Slot edited by the cascading picker and the search card. */
  activeSlot: CompareSlotId;
  /** Contour visibility on the BB-aligned overlay. */
  checked: Record<CompareSlotId, boolean>;
}

export const COMPARE_SLOTS_STORAGE_KEY = 'bikesize.compare.slots.v1';

/** Fresh default state (never shared by reference). */
export function defaultCompareSlots(): CompareSlots {
  return {
    blueId: null,
    orangeId: null,
    activeSlot: 'blue',
    checked: { blue: true, orange: true },
  };
}

/** Structural subset of the Web Storage API used by the helpers. */
interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function defaultStorage(): StorageLike | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

function asId(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function asBool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

interface StoredShape {
  blueId?: unknown;
  orangeId?: unknown;
  activeSlot?: unknown;
  checked?: { blue?: unknown; orange?: unknown };
}

/** Reads the stored slots, falling back to the defaults on any corruption. */
export function loadCompareSlots(storage: StorageLike | null = defaultStorage()): CompareSlots {
  if (!storage) return defaultCompareSlots();
  try {
    const raw = storage.getItem(COMPARE_SLOTS_STORAGE_KEY);
    if (!raw) return defaultCompareSlots();
    const parsed = JSON.parse(raw) as StoredShape;
    const checked = parsed.checked ?? {};
    const slots = defaultCompareSlots();
    slots.blueId = asId(parsed.blueId);
    slots.orangeId = asId(parsed.orangeId);
    slots.activeSlot = parsed.activeSlot === 'orange' ? 'orange' : 'blue';
    slots.checked = {
      blue: asBool(checked.blue, true),
      orange: asBool(checked.orange, true),
    };
    return slots;
  } catch {
    return defaultCompareSlots();
  }
}

/** Persists the slots; a blocked / full storage is a silent no-op. */
export function saveCompareSlots(
  slots: CompareSlots,
  storage: StorageLike | null = defaultStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(COMPARE_SLOTS_STORAGE_KEY, JSON.stringify(slots));
  } catch {
    /* private mode / quota — the in-memory state still works */
  }
}
