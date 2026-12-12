import type { RiderProfile } from '../types/geometry.types';
import { SegmentedControl } from '../../../shared/ui/SegmentedControl';
import { useTelegram } from '../../../shared/telegram/useTelegram';
import { POSTURE_HINTS, POSTURE_OPTIONS, POSTURE_TONES } from '../math/fitTerms';

export interface FitControlsProps {
  profile: RiderProfile;
  onChange: (next: RiderProfile) => void;
}

/**
 * Always-visible riding posture presets (`Спорт` / `Баланс` / `Комфорт`) plus the
 * one-line caption explaining how the preset shifts `Стэк` and `Рич`.
 *
 * Deliberately isolated from the Pro «Гибкость спины» cards: the posture lives on
 * `profile.posture`, the flexibility on `profile.flexibility`, and the calculator
 * applies both corrections independently.
 */
export function FitControls({ profile, onChange }: FitControlsProps) {
  const { hapticSelection } = useTelegram();
  const posture = profile.posture ?? 'balance';

  return (
    <section className="space-y-1.5 rounded-2xl bg-card p-3 ring-1 ring-line">
      <p className="text-[11px] font-semibold text-muted">Характер посадки</p>
      <SegmentedControl
        options={POSTURE_OPTIONS}
        value={posture}
        ariaLabel="Посадка"
        size="sm"
        tones={POSTURE_TONES}
        onChange={(next) => {
          hapticSelection();
          onChange({ ...profile, posture: next });
        }}
      />
      <p
        data-testid="posture-hint"
        aria-live="polite"
        className="text-[10px] leading-snug text-muted"
      >
        {POSTURE_HINTS[posture]}
      </p>
    </section>
  );
}

export default FitControls;
