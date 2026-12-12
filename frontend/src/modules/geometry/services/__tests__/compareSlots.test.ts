import { describe, expect, it } from 'vitest';
import {
  COMPARE_SLOTS_STORAGE_KEY,
  defaultCompareSlots,
  loadCompareSlots,
  saveCompareSlots,
  type CompareSlots,
} from '../compareSlots';

function fakeStorage(initial: string | null = null) {
  const map = new Map<string, string>();
  if (initial !== null) map.set(COMPARE_SLOTS_STORAGE_KEY, initial);
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

describe('compareSlots', () => {
  it('returns fresh defaults without storage', () => {
    const first = loadCompareSlots(null);
    expect(first).toEqual(defaultCompareSlots());
    expect(first).not.toBe(defaultCompareSlots());
  });

  it('round-trips persisted slots', () => {
    const storage = fakeStorage();
    const slots: CompareSlots = {
      blueId: 'frame-1',
      orangeId: 'frame-2',
      activeSlot: 'orange',
      checked: { blue: false, orange: true },
    };
    saveCompareSlots(slots, storage);
    expect(loadCompareSlots(storage)).toEqual(slots);
  });

  it('repairs corrupted or foreign payloads', () => {
    expect(loadCompareSlots(fakeStorage('{not json'))).toEqual(defaultCompareSlots());
    expect(
      loadCompareSlots(fakeStorage(JSON.stringify({ blueId: 5, activeSlot: 'x' }))),
    ).toEqual(defaultCompareSlots());
  });

  it('survives a blocked storage', () => {
    const blocked = {
      getItem() {
        throw new Error('blocked');
      },
      setItem() {
        throw new Error('blocked');
      },
    };
    expect(loadCompareSlots(blocked)).toEqual(defaultCompareSlots());
    expect(() => saveCompareSlots(defaultCompareSlots(), blocked)).not.toThrow();
  });
});
