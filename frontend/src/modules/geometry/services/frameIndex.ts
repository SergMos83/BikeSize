/**
 * Catalog indexing for the «База и сравнение» tab.
 *
 * `GET /api/v1/geometry/frames` returns one row per frame *size*, but the
 * cascading «Бренд → Модель (год)» picker and the big size stepper need
 * families: one entry per `brand + model + model_year` holding every size.
 * Pure functions only (no React, no I/O) so they stay unit-testable.
 */
import type { CatalogFrame, Discipline, FrameFamily } from '../types/geometry.types';
import { ARCHIVE_SHORT_LABEL, formatFrameTitle } from '../math/frameMarket';
import { DISCIPLINE_SENTENCE } from '../math/fitTerms';
import { estimateRiderHeight, heightFitsRange } from '../math/riderHeight';

/** Filter chips of the catalog card, in display order. */
export type FrameFilter = 'mine' | 'all' | 'road' | 'gravel' | 'mtb' | 'city';

export const FRAME_FILTERS: readonly { id: FrameFilter; label: string }[] = [
  { id: 'mine', label: 'Под мой рост' },
  { id: 'all', label: 'Все' },
  { id: 'road', label: 'Шоссе' },
  { id: 'gravel', label: 'Грэвел' },
  { id: 'mtb', label: 'МТБ' },
  { id: 'city', label: 'Город' },
];

/** «Под мой рост» window: same ±18 mm as the backend matching engine. */
export const FIT_WINDOW_MM = 18;

/** Rider targets the «Под мой рост» chip and the default size are based on. */
export interface FitTargets {
  stackMm: number;
  reachMm: number;
  /** Rider height — feeds the shared geometry → rider-height estimator. */
  heightCm?: number;
}

/** Minimal option shape consumed by `shared/ui/SearchableSelect`. */
export interface PickerOption {
  id: string;
  label: string;
  hint?: string;
}

/** Stable family key: `Merida|Big.Nine 500|2018`. */
export function familyKeyOf(frame: {
  brand: string;
  model: string;
  modelYear?: number | null;
}): string {
  return `${frame.brand}|${frame.model}|${frame.modelYear ?? 'na'}`;
}

/** Groups catalog rows into families, sizes ascending by stack. */
export function buildFamilies(frames: CatalogFrame[]): FrameFamily[] {
  const map = new Map<string, FrameFamily>();
  for (const frame of frames) {
    const key = familyKeyOf(frame);
    const existing = map.get(key);
    if (existing) {
      existing.sizes.push(frame);
      continue;
    }
    map.set(key, {
      key,
      brand: frame.brand,
      model: frame.model,
      modelYear: frame.modelYear,
      discipline: frame.discipline,
      isCurrentMarket: frame.isCurrentMarket,
      sizes: [frame],
    });
  }
  const families = [...map.values()];
  for (const family of families) family.sizes.sort((a, b) => a.stackMm - b.stackMm);
  return families.sort(
    (a, b) =>
      a.brand.localeCompare(b.brand) ||
      a.model.localeCompare(b.model) ||
      (b.modelYear ?? 0) - (a.modelYear ?? 0),
  );
}

/** `Merida Big.Nine 500 (2018)` — model year included when known. */
export function familyLabel(family: FrameFamily): string {
  return formatFrameTitle(family);
}

/** Filters families by the chip; `mine` keeps families with one size in the window. */
export function filterFamilies(
  families: FrameFamily[],
  filter: FrameFilter,
  targets?: FitTargets,
): FrameFamily[] {
  if (filter === 'all') return families;
  if (filter === 'mine') {
    if (!targets) return families;
    const heightCm = targets.heightCm;
    return families.filter((family) => {
      const geometryFits = family.sizes.some(
        (size) =>
          Math.abs(size.stackMm - targets.stackMm) <= FIT_WINDOW_MM &&
          Math.abs(size.reachMm - targets.reachMm) <= FIT_WINDOW_MM,
      );
      if (!geometryFits) return false;
      // Same corrected estimator as «Примерить на себя» — a tall-stack frame
      // must not stay in the «Под мой рост» list for a rider it cannot fit.
      if (heightCm === undefined) return true;
      return family.sizes.some((size) =>
        heightFitsRange(estimateRiderHeight(size), heightCm),
      );
    });
  }
  return families.filter((family) => family.discipline === (filter as Discipline));
}

/** Family that owns `frameId`, or `null`. */
export function familyOf(families: FrameFamily[], frameId?: string | null): FrameFamily | null {
  if (!frameId) return null;
  return (
    families.find((family) => family.sizes.some((size) => size.id === frameId)) ?? null
  );
}

/** `Brand` rows for the cascading picker. */
export function brandOptions(families: FrameFamily[]): PickerOption[] {
  const counts = new Map<string, number>();
  for (const family of families) counts.set(family.brand, (counts.get(family.brand) ?? 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([brand, count]) => ({ id: brand, label: brand, hint: `${count} мод.` }));
}

/** `Модель (год)` rows of one brand, archive families marked. */
export function modelOptions(families: FrameFamily[], brand: string | null): PickerOption[] {
  return families
    .filter((family) => !brand || family.brand === brand)
    .map((family) => ({
      id: family.key,
      label: familyLabel(family),
      hint: family.isCurrentMarket
        ? DISCIPLINE_SENTENCE[family.discipline]
        : ARCHIVE_SHORT_LABEL,
    }));
}

/** Size of `family` closest to the rider targets (falls back to the middle). */
export function pickSize(family: FrameFamily, targets?: FitTargets): CatalogFrame {
  if (targets && family.sizes.length > 0) {
    let best = family.sizes[0];
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const size of family.sizes) {
      const distance =
        Math.abs(size.stackMm - targets.stackMm) + Math.abs(size.reachMm - targets.reachMm);
      if (distance < bestDistance) {
        best = size;
        bestDistance = distance;
      }
    }
    return best;
  }
  return family.sizes[Math.floor(family.sizes.length / 2)];
}

/** Index of `frameId` inside its family (`0` when unknown). */
export function sizeIndex(family: FrameFamily | null, frameId?: string | null): number {
  if (!family) return 0;
  const index = family.sizes.findIndex((size) => size.id === frameId);
  return index < 0 ? 0 : index;
}

/** Neighbour size by `delta`, or `null` at the ends of the ladder. */
export function stepSize(
  family: FrameFamily | null,
  frameId: string | null | undefined,
  delta: number,
): CatalogFrame | null {
  if (!family) return null;
  const next = sizeIndex(family, frameId) + delta;
  if (next < 0 || next >= family.sizes.length) return null;
  return family.sizes[next];
}
