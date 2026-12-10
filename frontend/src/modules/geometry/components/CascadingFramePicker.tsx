import { useMemo } from 'react';
import SearchableSelect from '../../../shared/ui/SearchableSelect';
import type { FrameFamily } from '../types/geometry.types';
import { ARCHIVE_SHORT_LABEL } from '../math/frameMarket';
import { DISCIPLINE_SENTENCE } from '../math/fitTerms';
import { brandOptions, familyLabel, modelOptions } from '../services/frameIndex';

export interface CascadingFramePickerProps {
  /** Families of the currently visible (filtered) catalog. */
  families: FrameFamily[];
  /** Selected family key of the active slot. */
  valueKey: string | null;
  accent: 'blue' | 'orange';
  onSelectFamily: (key: string) => void;
}

/**
 * Cascading «Бренд → Модель (год)» search card.
 *
 * The card border mirrors the active slot below it (blue or orange), so it is
 * always obvious which bike the picker is editing. Choosing a brand jumps to its
 * first model, choosing a model switches the slot to that family.
 */
export function CascadingFramePicker({
  families,
  valueKey,
  accent,
  onSelectFamily,
}: CascadingFramePickerProps) {
  const selected = families.find((family) => family.key === valueKey) ?? null;
  const activeBrand = selected?.brand ?? families[0]?.brand ?? null;

  const brands = useMemo(() => brandOptions(families), [families]);
  const models = useMemo(() => modelOptions(families, activeBrand), [families, activeBrand]);

  /** Picking a brand jumps to its first model, so the two selects stay linked. */
  const pickBrand = (next: string) => {
    const first = families.find((family) => family.brand === next);
    if (first) onSelectFamily(first.key);
  };

  const border = accent === 'orange' ? 'border-orange-500' : 'border-[#2E8BE6]';
  const dot = accent === 'orange' ? 'bg-orange-500' : 'bg-accent';

  return (
    <section className={`space-y-2 rounded-2xl border bg-card p-3 ${border}`}>
      <div className="flex items-center justify-between gap-2 px-1">
        <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted">
          <span className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />
          Поиск модели
        </span>
        {selected ? (
          <span className="shrink-0 text-[9px] font-medium text-muted">
            {selected.isCurrentMarket
              ? `${DISCIPLINE_SENTENCE[selected.discipline]} · ${selected.sizes.length} разм.`
              : `${ARCHIVE_SHORT_LABEL} · ${selected.sizes.length} разм.`}
          </span>
        ) : null}
      </div>

      <SearchableSelect
        label="Бренд"
        value={activeBrand}
        options={brands}
        onChange={pickBrand}
        placeholder="Выберите бренд"
        searchPlaceholder="Поиск бренда"
      />

      <SearchableSelect
        label="Модель (год)"
        value={selected?.key ?? null}
        options={models}
        onChange={onSelectFamily}
        placeholder="Выберите модель"
        searchPlaceholder="Модель или год"
      />

      {selected ? (
        <p className="truncate px-1 text-[10px] text-muted">{familyLabel(selected)}</p>
      ) : null}
    </section>
  );
}

export default CascadingFramePicker;
