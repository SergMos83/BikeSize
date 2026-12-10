import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FitMode, RiderProfile } from '../types/geometry.types';
import { INSEAM_RATIO } from '../math/constants';
import { VerticalSlider } from '../../../shared/ui/VerticalSlider';
import { useTelegram } from '../../../shared/telegram/useTelegram';
import ProMeasurements from './ProMeasurements';
import RiderSilhouette from './RiderSilhouette';
import HowToMeasureModal from './HowToMeasureModal';

export interface MeasurementsCardProps {
  profile: RiderProfile;
  mode: FitMode;
  onChange: (next: RiderProfile) => void;
  /** `Pro-режим` checkbox of the card header (fires `pro_mode_opened` upstream). */
  onTogglePro: (next: boolean) => void;
}

/**
 * Symmetric 3-column body measurement card:
 * thin vertical inseam slider · interactive silhouette · thin vertical height
 * slider, plus the «не знаю инсим» checkbox and the book-measurement modal.
 *
 * The `Pro-режим` checkbox lives in the card header; checking it expands the Pro
 * inputs («Размах рук», «Гибкость спины», «Размер стопы EU») at the card bottom.
 */
export function MeasurementsCard({ profile, mode, onChange, onTogglePro }: MeasurementsCardProps) {
  const [helpOpen, setHelpOpen] = useState(false);
  /** T-pose is shown only while «Размах рук» is being dragged (+2 s tail). */
  const [armSpanActive, setArmSpanActive] = useState(false);
  const poseTimer = useRef<number | null>(null);
  const { hapticSelection } = useTelegram();
  const isPro = mode === 'pro';

  const markArmSpanInteraction = useCallback(() => {
    setArmSpanActive(true);
    if (poseTimer.current !== null) window.clearTimeout(poseTimer.current);
    poseTimer.current = window.setTimeout(() => setArmSpanActive(false), 2000);
  }, []);

  useEffect(
    () => () => {
      if (poseTimer.current !== null) window.clearTimeout(poseTimer.current);
    },
    [],
  );

  const patch = (next: Partial<RiderProfile>) => onChange({ ...profile, ...next });
  const estimatedInseamCm = useMemo(
    () => Math.round(profile.heightCm * INSEAM_RATIO * 10) / 10,
    [profile.heightCm],
  );
  const effectiveInseamCm = profile.isInseamEstimated ? estimatedInseamCm : profile.inseamCm;

  return (
    <section className="space-y-3 rounded-2xl bg-card p-3 ring-1 ring-line">
      <div className="flex items-center justify-between gap-2 px-1">
        <p className="text-[11px] font-semibold text-muted">
          Замеры тела <span className="font-normal">в см</span>
        </p>
        <label className="flex cursor-pointer items-center gap-1.5">
          <input
            type="checkbox"
            checked={isPro}
            onChange={(event) => {
              hapticSelection();
              onTogglePro(event.target.checked);
            }}
            aria-label="Pro-режим"
            className="h-4 w-4 shrink-0 rounded border-line accent-[#2E8BE6]"
          />
          <span className={`text-[10px] font-semibold ${isPro ? 'text-accent' : 'text-muted'}`}>
            Pro-режим
          </span>
        </label>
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

        <div className="min-w-0 flex-1">
          <RiderSilhouette
            heightCm={profile.heightCm}
            inseamCm={effectiveInseamCm}
            armSpanCm={profile.armSpanCm ?? profile.heightCm}
            tPose={isPro && armSpanActive}
            discipline={profile.discipline}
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

      {isPro ? (
        <ProMeasurements
          profile={profile}
          onChange={onChange}
          onArmSpanInteract={markArmSpanInteraction}
        />
      ) : null}

      <HowToMeasureModal open={helpOpen} onClose={() => setHelpOpen(false)} />
    </section>
  );
}

export default MeasurementsCard;
