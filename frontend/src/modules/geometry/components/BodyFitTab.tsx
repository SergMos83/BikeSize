import { useCallback, useState } from 'react';
import type { FitMode, MatchedBike, Posture, RiderProfile } from '../types/geometry.types';
import type { FitResult } from '../math/calculator';
import { DISCIPLINE_OPTIONS } from '../math/fitTerms';
import { SegmentedControl } from '../../../shared/ui/SegmentedControl';
import { trackEvent } from '../../../shared/analytics/trackEvent';
import { useTelegram } from '../../../shared/telegram/useTelegram';
import FitControls from './FitControls';
import FitResultsCard from './FitResultsCard';
import CrankLengthControl from './CrankLengthControl';
import GarageProfileBar from './GarageProfileBar';
import MeasurementsCard from './MeasurementsCard';

export interface BodyFitTabProps {
  profile: RiderProfile;
  result: FitResult;
  matches: MatchedBike[];
  isLoadingMatches: boolean;
  onChange: (next: RiderProfile) => void;
  /** Top-3 row tap → «База и сравнение» with this bike in the blue slot. */
  onSelectMatch: (bike: MatchedBike) => void;
  /** «Посмотреть все подходящие модели» → catalog tab with «Под мой рост». */
  onOpenCatalog: () => void;
}

/**
 * Auto-reset guard of the `⚡ Профи` preset: switching `Pro-режим` off must never
 * leave the rider in an invisible Pro posture, so it falls back to `Спорт`.
 */
export function postureAfterProToggle(
  posture: Posture | undefined,
  proEnabled: boolean,
): Posture {
  if (!proEnabled && posture === 'pro_peloton') return 'sport';
  return posture ?? 'balance';
}

/**
 * «Подбор размера» tab: garage profiles, the symmetric measurement card (its
 * header holds the `Pro-режим` pill), the bottom input block («Тип велосипеда» +
 * «Характер посадки» with its one-line posture caption) placed right above the
 * results card, so toggling either control updates the numbers and the diagram
 * that are already in view.
 */
export function BodyFitTab({
  profile,
  result,
  matches,
  isLoadingMatches,
  onChange,
  onSelectMatch,
  onOpenCatalog,
}: BodyFitTabProps) {
  const { hapticSelection } = useTelegram();
  const [mode, setMode] = useState<FitMode>('basic');

  /** `Pro-режим` checkbox of the «Замеры тела» card header. */
  const togglePro = useCallback(
    (next: boolean) => {
      setMode(next ? 'pro' : 'basic');
      const posture = postureAfterProToggle(profile.posture, next);
      if (posture !== (profile.posture ?? 'balance')) onChange({ ...profile, posture });
      if (next) trackEvent('pro_mode_opened');
    },
    [onChange, profile],
  );

  return (
    <div className="space-y-3">
      <GarageProfileBar profile={profile} onApply={onChange} />

      <MeasurementsCard profile={profile} mode={mode} onChange={onChange} onTogglePro={togglePro} />

      <section className="space-y-1.5 rounded-2xl bg-card p-3 ring-1 ring-line">
        <p className="text-[11px] font-semibold text-muted">Тип велосипеда</p>
        <SegmentedControl
          options={DISCIPLINE_OPTIONS}
          value={profile.discipline}
          ariaLabel="Тип велосипеда"
          onChange={(next) => {
            hapticSelection();
            onChange({ ...profile, discipline: next });
          }}
        />
      </section>

      <FitControls profile={profile} onChange={onChange} proMode={mode === 'pro'} />

      <CrankLengthControl
        recommendedCrankMm={result.crankFitAdjustments?.recommendedCrankMm ?? result.crankLengthMm}
        selectedCrankMm={profile.selectedCrankMm ?? result.crankLengthMm}
        onChange={(next) => onChange({ ...profile, selectedCrankMm: next })}
      />

      <FitResultsCard
        profile={profile}
        result={result}
        matches={matches}
        isLoadingMatches={isLoadingMatches}
        onSelectMatch={onSelectMatch}
        onOpenCatalog={onOpenCatalog}
      />
    </div>
  );
}

export default BodyFitTab;
