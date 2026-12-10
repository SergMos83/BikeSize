import type { RiderProfile } from '../types/geometry.types';
import { Stepper } from '../../../shared/ui/Stepper';
import { useTelegram } from '../../../shared/telegram/useTelegram';
import { APE_INDEX_TERM, FLEXIBILITY_OPTIONS, apeIndexCm } from '../math/fitTerms';
import FlexibilityIcon from './FlexibilityIcon';

export interface ProMeasurementsProps {
  profile: RiderProfile;
  onChange: (next: RiderProfile) => void;
  /** Fired while «Размах рук» moves — the silhouette then shows the T-pose. */
  onArmSpanInteract?: () => void;
}

/** `+6 см` / `−4 см` for the arm span index. */
const signedCm = (value: number): string =>
  `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value)} см`;

/**
 * Pro inputs of the «Замеры тела» card: arm span (+ «Индекс рук»), the three
 * spine-flexibility cards and the foot-size stepper.
 *
 * Rendered only while the `Pro-режим` checkbox of the card is on. The flexibility
 * here is fully independent of the always-visible «Посадка» control.
 */
export function ProMeasurements({ profile, onChange, onArmSpanInteract }: ProMeasurementsProps) {
  const { hapticSelection } = useTelegram();
  const patch = (next: Partial<RiderProfile>) => onChange({ ...profile, ...next });

  const flexibility = profile.flexibility ?? 'medium';
  const shoeSizeEu = profile.shoeSizeEu ?? 40;
  /** Pro mode always shows the slider — it defaults to the current «Рост». */
  const armSpanCm = profile.armSpanCm ?? profile.heightCm;

  return (
    <div className="space-y-3 border-t border-line pt-3">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-medium text-muted">Размах рук</p>
          {profile.armSpanCm !== undefined ? (
            <button
              type="button"
              onClick={() => patch({ armSpanCm: undefined })}
              className="text-[10px] text-muted underline"
            >
              Сбросить
            </button>
          ) : null}
        </div>
        <input
          type="range"
          min={140}
          max={220}
          step={1}
          value={armSpanCm}
          aria-label="Размах рук"
          onPointerDown={onArmSpanInteract}
          onKeyDown={onArmSpanInteract}
          onChange={(event) => {
            onArmSpanInteract?.();
            patch({ armSpanCm: Number(event.target.value) });
          }}
          className="thin-range h-2 w-full"
        />
        <div className="flex justify-between text-[10px] text-muted">
          <span>{armSpanCm} см</span>
          <span>
            {APE_INDEX_TERM}: {signedCm(apeIndexCm(armSpanCm, profile.heightCm))}
          </span>
        </div>
      </div>

      <div className="space-y-1.5">
        <p className="text-[11px] font-medium text-muted">Гибкость спины</p>
        <div className="grid grid-cols-3 gap-2">
          {FLEXIBILITY_OPTIONS.map((option) => {
            const active = flexibility === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  hapticSelection();
                  patch({ flexibility: option.id });
                }}
                className={`flex flex-col items-center gap-1 rounded-xl px-1 py-2 text-[10px] font-semibold ring-1 transition ${
                  active ? 'bg-soft text-accent ring-accent' : 'bg-soft text-muted ring-line'
                }`}
              >
                <FlexibilityIcon level={option.id} active={active} />
                <span className="text-center leading-tight">
                  {option.label}
                  <br />
                  <span className="font-normal">{option.hint}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <Stepper
        id="rider-shoe"
        label="Размер стопы"
        value={shoeSizeEu}
        min={35}
        max={48}
        unit="EU"
        haptic="impact"
        hint="Влияет на длину шатунов и риск оверлапа"
        onChange={(next) => patch({ shoeSizeEu: next })}
      />
    </div>
  );
}

export default ProMeasurements;
