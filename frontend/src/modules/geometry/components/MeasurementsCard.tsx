import { useMemo, useState } from 'react';
import type { FitMode, RiderProfile } from '../types/geometry.types';
import { INSEAM_RATIO } from '../math/constants';
import { VerticalSlider } from '../../../shared/ui/VerticalSlider';
import RiderSilhouette from './RiderSilhouette';
import HowToMeasureModal from './HowToMeasureModal';

export interface MeasurementsCardProps {
  profile: RiderProfile;
  mode: FitMode;
  onChange: (next: RiderProfile) => void;
}

/**
 * Symmetric 3-column body measurement card:
 * thin vertical inseam slider · interactive silhouette · thin vertical height
 * slider, plus the «не знаю инсим» checkbox and the book-measurement modal.
 */
export function MeasurementsCard({ profile, mode, onChange }: MeasurementsCardProps) {
  const [helpOpen, setHelpOpen] = useState(false);

  const patch = (next: Partial<RiderProfile>) => onChange({ ...profile, ...next });
  const estimatedInseamCm = useMemo(
    () => Math.round(profile.heightCm * INSEAM_RATIO * 10) / 10,
    [profile.heightCm],
  );
  const effectiveInseamCm = profile.isInseamEstimated ? estimatedInseamCm : profile.inseamCm;

  return (
    <section className="space-y-3 rounded-2xl bg-card p-3 ring-1 ring-line">
      <div className="flex items-center justify-between px-1">
        <p className="text-[11px] font-semibold text-muted">Замеры тела</p>
        <p className="text-[10px] text-muted">в сантиметрах</p>
      </div>

      <div className="flex items-start justify-between gap-1">
        <VerticalSlider
          id="rider-inseam"
          label="Ноги (инсим)"
          value={profile.isInseamEstimated ? estimatedInseamCm : profile.inseamCm}
          min={60}
          max={105}
          step={0.5}
          display={`${effectiveInseamCm} см`}
          disabled={profile.isInseamEstimated}
          hint="60–105"
          onChange={(next) => patch({ inseamCm: next })}
        />

        <div className="flex-1">
          <RiderSilhouette
            heightCm={profile.heightCm}
            inseamCm={effectiveInseamCm}
            armSpanCm={profile.armSpanCm}
            isPro={mode === 'pro'}
          />
        </div>

        <VerticalSlider
          id="rider-height"
          label="Рост"
          value={profile.heightCm}
          min={140}
          max={215}
          step={1}
          display={`${profile.heightCm} см`}
          hint="140–215"
          onChange={(next) => patch({ heightCm: next })}
        />
      </div>

      <div className="flex items-start gap-2">
        <label className="flex flex-1 cursor-pointer items-start gap-2 text-[11px] leading-snug text-ink">
          <input
            type="checkbox"
            checked={profile.isInseamEstimated}
            onChange={(event) => patch({ isInseamEstimated: event.target.checked })}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-line accent-[#2E8BE6]"
          />
          <span>
            Не знаю длину ног (инсим)
            {profile.isInseamEstimated ? (
              <span className="ml-1 text-muted">
                — берем {estimatedInseamCm} см (46% роста), расчет приблизительный
              </span>
            ) : null}
          </span>
        </label>

        <button
          type="button"
          onClick={() => setHelpOpen(true)}
          aria-label="Как измерить инсим с книгой"
          className="shrink-0 rounded-full bg-soft px-2.5 py-1 text-[10px] font-semibold text-accent ring-1 ring-line active:opacity-80"
        >
          ? Как измерить
        </button>
      </div>

      <HowToMeasureModal open={helpOpen} onClose={() => setHelpOpen(false)} />
    </section>
  );
}

export default MeasurementsCard;
