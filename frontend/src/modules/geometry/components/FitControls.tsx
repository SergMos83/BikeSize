import type { Flexibility, FitMode, RiderProfile } from '../types/geometry.types';
import { SegmentedControl } from '../../../shared/ui/SegmentedControl';
import { Stepper } from '../../../shared/ui/Stepper';
import { useTelegram } from '../../../shared/telegram/useTelegram';
import {
  APE_INDEX_TERM,
  FLEXIBILITY_OPTIONS,
  POSTURE_OPTIONS,
  POSTURE_TONES,
  apeIndexCm,
} from '../math/fitTerms';

export interface FitControlsProps {
  profile: RiderProfile;
  mode: FitMode;
  onChange: (next: RiderProfile) => void;
}

/** Mini stick-figure icon: how far the hands reach towards the floor. */
function FlexIcon({ level, active }: { level: Flexibility; active: boolean }) {
  const handY = level === 'high' ? 26 : level === 'medium' ? 18 : 11;
  const stroke = active ? '#2E8BE6' : 'currentColor';
  return (
    <svg viewBox="0 0 40 32" className="h-8 w-10" aria-hidden="true">
      <line x1="4" y1="29" x2="36" y2="29" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.5" />
      <circle cx="14" cy="8" r="3.4" fill="none" stroke={stroke} strokeWidth="1.6" />
      <line x1="14" y1="12" x2="17" y2="22" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
      <line x1="17" y1="22" x2="15" y2="29" stroke={stroke} strokeWidth="1.6" />
      <line x1="17" y1="22" x2="21" y2="29" stroke={stroke} strokeWidth="1.6" />
      <line x1="14" y1="15" x2="27" y2={handY} stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="27" cy={handY} r="1.8" fill="#2E8BE6" />
    </svg>
  );
}

/** `+6 см` / `−4 см` for the arm span index. */
const signedCm = (value: number): string =>
  `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value)} см`;

/**
 * One-tap fit controls: the always-visible riding posture switch and the Pro
 * block (arm span + «индекс рук», spine flexibility cards, foot size stepper).
 */
export function FitControls({ profile, mode, onChange }: FitControlsProps) {
  const { hapticSelection } = useTelegram();
  const patch = (next: Partial<RiderProfile>) => onChange({ ...profile, ...next });

  const flexibility = profile.flexibility ?? 'medium';
  const shoeSizeEu = profile.shoeSizeEu ?? 40;
  const armSpanCm = profile.armSpanCm;

  return (
    <section className="space-y-3 rounded-2xl bg-card p-3 ring-1 ring-line">
      <div className="space-y-1.5">
        <p className="text-[11px] font-semibold text-muted">Посадка</p>
        <SegmentedControl
          options={POSTURE_OPTIONS}
          value={flexibility}
          ariaLabel="Посадка"
          size="sm"
          tones={POSTURE_TONES}
          onChange={(next) => {
            hapticSelection();
            patch({ flexibility: next });
          }}
        />
      </div>

      {mode === 'pro' ? (
        <div className="space-y-3 border-t border-line pt-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-medium text-muted">Размах рук</p>
              {armSpanCm !== undefined ? (
                <button
                  type="button"
                  onClick={() => patch({ armSpanCm: undefined })}
                  className="text-[10px] text-muted underline"
                >
                  Сбросить
                </button>
              ) : null}
            </div>
            {armSpanCm === undefined ? (
              <button
                type="button"
                onClick={() => patch({ armSpanCm: 170 })}
                className="w-full rounded-xl border border-dashed border-line px-3 py-2 text-[11px] text-muted active:text-ink"
              >
                + Указать размах рук
              </button>
            ) : (
              <>
                <input
                  type="range"
                  min={140}
                  max={220}
                  step={1}
                  value={armSpanCm}
                  aria-label="Размах рук"
                  onChange={(event) => patch({ armSpanCm: Number(event.target.value) })}
                  className="thin-range h-2 w-full"
                />
                <div className="flex justify-between text-[10px] text-muted">
                  <span>{armSpanCm} см</span>
                  <span>
                    {APE_INDEX_TERM}: {signedCm(apeIndexCm(armSpanCm, profile.heightCm))}
                  </span>
                </div>
              </>
            )}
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
                    <FlexIcon level={option.id} active={active} />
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
      ) : null}
    </section>
  );
}

export default FitControls;
