import { useMemo, useState } from 'react';
import type { CatalogFrame, RiderProfile } from '../types/geometry.types';
import type { FitResult } from '../math/calculator';
import { compareTwoFrames } from '../math/comparator';
import useFrameCatalog from '../hooks/useFrameCatalog';
import {
  buildFamilies,
  familyOf,
  filterFamilies,
  pickSize,
  stepSize,
  type FitTargets,
  type FrameFilter,
} from '../services/frameIndex';
import { buildDiagnostics, personalTips } from '../services/diagnostics';
import type { CompareSlotId, CompareSlots } from '../services/compareSlots';
import type { FrameAlignment } from '../svg/frameAlignment';
import AlignmentToggle from './AlignmentToggle';
import BikeOverlaySvg from './BikeOverlaySvg';
import BikeSlotCard from './BikeSlotCard';
import CascadingFramePicker from './CascadingFramePicker';
import CompareVerdict from './CompareVerdict';
import FilterChips from './FilterChips';
import FitDiagnostics from './FitDiagnostics';
import GeometryComparisonTable from './GeometryComparisonTable';
import GeometrySheet from './GeometrySheet';
import ShareComparisonButton from './ShareComparisonButton';

export interface CompareTabProps {
  riderProfile: RiderProfile;
  riderResult: FitResult;
  /** Lifted slot state (`App` owns it, so tab switches keep both bikes). */
  slots: CompareSlots;
  onSlotsChange: (next: CompareSlots) => void;
  /** Filter chip preselected by the «Посмотреть все подходящие модели» link. */
  initialFilter?: FrameFilter;
}

interface SheetState {
  frame: CatalogFrame;
  tips: string[];
}

/**
 * «База и сравнение»: the 525-frame catalog.
 *
 * Cascading `Бренд → Модель (год)` search card (its border mirrors the active
 * slot), filter chips, two bike slot cards with a full-width size stepper, the
 * auto-scaled BB-aligned overlay of the checked contours, «Примерить на себя»
 * diagnostics and the geometry bottom sheet.
 */
export function CompareTab({
  riderProfile,
  riderResult,
  slots,
  onSlotsChange,
  initialFilter = 'all',
}: CompareTabProps) {
  const { frames, isLoading, error } = useFrameCatalog();
  const [filter, setFilter] = useState<FrameFilter>(initialFilter);
  const [sheet, setSheet] = useState<SheetState | null>(null);
  /** `По земле` (default): tire bottoms on the ground; `По каретке`: BB at (0, 0). */
  const [alignment, setAlignment] = useState<FrameAlignment>('ground');
  const { blueId, orangeId, activeSlot, checked } = slots;

  const patch = (next: Partial<CompareSlots>) => onSlotsChange({ ...slots, ...next });
  const setId = (slot: CompareSlotId, id: string) =>
    patch(slot === 'blue' ? { blueId: id } : { orangeId: id });
  const setActiveSlot = (slot: CompareSlotId) => {
    if (slot !== activeSlot) patch({ activeSlot: slot });
  };
  const toggleChecked = (slot: CompareSlotId) =>
    patch({ checked: { ...checked, [slot]: !checked[slot] } });

  const targets: FitTargets = useMemo(
    () => ({
      stackMm: riderResult.targetStackMm,
      reachMm: riderResult.targetReachMm,
      heightCm: riderProfile.heightCm,
    }),
    [riderResult, riderProfile.heightCm],
  );
  const families = useMemo(() => buildFamilies(frames), [frames]);
  const visible = useMemo(
    () => filterFamilies(families, filter, targets),
    [families, filter, targets],
  );

  const familyA = familyOf(families, blueId) ?? visible[0] ?? null;
  const familyB = familyOf(families, orangeId) ?? visible[1] ?? visible[0] ?? null;
  const frameA = familyA
    ? (familyA.sizes.find((size) => size.id === blueId) ?? pickSize(familyA, targets))
    : null;
  const frameB = familyB
    ? (familyB.sizes.find((size) => size.id === orangeId) ?? pickSize(familyB, targets))
    : null;
  const activeFamily = activeSlot === 'blue' ? familyA : familyB;

  const selectFamily = (key: string) => {
    const family = families.find((item) => item.key === key);
    if (family) setId(activeSlot, pickSize(family, targets).id);
  };

  const stepFrame = (slot: CompareSlotId, delta: number) => {
    const family = slot === 'blue' ? familyA : familyB;
    const frame = slot === 'blue' ? frameA : frameB;
    const next = stepSize(family, frame?.id, delta);
    if (next) setId(slot, next.id);
  };

  const overlayFrames: { frame: CatalogFrame; accent: 'blue' | 'orange' }[] = [];
  if (checked.blue && frameA) overlayFrames.push({ frame: frameA, accent: 'blue' });
  if (checked.orange && frameB) overlayFrames.push({ frame: frameB, accent: 'orange' });

  const diagnostics = buildDiagnostics(overlayFrames, riderResult);
  const comparison = frameA && frameB ? compareTwoFrames(frameA, frameB, riderResult) : null;

  const openTips = (frameId: string) => {
    const frame = frames.find((item) => item.id === frameId);
    if (frame) setSheet({ frame, tips: personalTips(frame, riderProfile, riderResult) });
  };

  /** «Вам лучше подойдёт…» tap → geometry sheet of the winning bike + tips. */
  const openBetter = () => {
    const better = comparison?.betterFrame === 'b' ? frameB : comparison?.betterFrame === 'a' ? frameA : null;
    if (better) setSheet({ frame: better, tips: personalTips(better, riderProfile, riderResult) });
  };

  return (
    <section className="space-y-3">
      {isLoading ? <p className="px-1 text-[11px] text-muted">Загрузка каталога…</p> : null}
      {error ? <p className="px-1 text-[11px] font-medium text-rose-500">{error}</p> : null}
      {!isLoading && !error && families.length === 0 ? (
        <p className="px-1 text-[11px] text-muted">В каталоге пока нет рам.</p>
      ) : null}

      <CascadingFramePicker
        families={visible}
        valueKey={activeFamily?.key ?? null}
        accent={activeSlot}
        onSelectFamily={selectFamily}
      />

      <FilterChips value={filter} onChange={setFilter} />

      <BikeSlotCard
        accent="blue"
        family={familyA}
        frame={frameA}
        isActive={activeSlot === 'blue'}
        isChecked={checked.blue}
        onActivate={() => setActiveSlot('blue')}
        onToggleCheck={() => toggleChecked('blue')}
        onStepSize={(delta) => stepFrame('blue', delta)}
        onOpenDetails={() => {
          if (frameA) setSheet({ frame: frameA, tips: [] });
        }}
      />

      <BikeSlotCard
        accent="orange"
        family={familyB}
        frame={frameB}
        isActive={activeSlot === 'orange'}
        isChecked={checked.orange}
        onActivate={() => setActiveSlot('orange')}
        onToggleCheck={() => toggleChecked('orange')}
        onStepSize={(delta) => stepFrame('orange', delta)}
        onOpenDetails={() => {
          if (frameB) setSheet({ frame: frameB, tips: [] });
        }}
      />

      <div className="space-y-1 rounded-2xl bg-card p-2 ring-1 ring-line">
        <div className="flex items-center justify-between gap-2 px-1">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-muted">
            Наложение
          </span>
          <AlignmentToggle value={alignment} onChange={setAlignment} />
        </div>
        <BikeOverlaySvg frames={overlayFrames} alignment={alignment} />
      </div>

      {frameA && frameB ? (
        <GeometryComparisonTable
          frames={[
            { frame: frameA, accent: 'blue' },
            { frame: frameB, accent: 'orange' },
          ]}
        />
      ) : null}

      <FitDiagnostics items={diagnostics} onOpen={openTips} />

      {comparison ? (
        <CompareVerdict
          stackDeltaMm={comparison.stackDeltaMm}
          reachDeltaMm={comparison.reachDeltaMm}
          riderFitVerdict={comparison.riderFitVerdict}
          betterFrame={comparison.betterFrame}
          onOpenBetter={openBetter}
        />
      ) : null}

      <ShareComparisonButton frameA={frameA} frameB={frameB} alignment={alignment} />

      <GeometrySheet
        frame={sheet?.frame ?? null}
        tips={sheet?.tips ?? []}
        onClose={() => setSheet(null)}
      />
    </section>
  );
}

export default CompareTab;