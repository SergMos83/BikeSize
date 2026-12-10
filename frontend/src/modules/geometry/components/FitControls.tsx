import type { RiderProfile } from '../types/geometry.types';
import { SegmentedControl } from '../../../shared/ui/SegmentedControl';
import { useTelegram } from '../../../shared/telegram/useTelegram';
import { POSTURE_OPTIONS, POSTURE_TONES } from '../math/fitTerms';

export interface FitControlsProps {
  profile: RiderProfile;
  onChange: (next: RiderProfile) => void;
}

/**
 * Always-visible riding posture presets (`Спорт` / `Баланс` / `Комфорт`).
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
      <p className="text-[11px] font-semibold text-muted">Посадка</p>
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
    </section>
  );
}

export default FitControls;
