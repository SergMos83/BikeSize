import { useState } from 'react';
import type { FitMode, MatchedBike, RiderProfile } from '../types/geometry.types';
import type { FitResult } from '../math/calculator';
import { DISCIPLINE_OPTIONS } from '../math/fitTerms';
import { SegmentedControl } from '../../../shared/ui/SegmentedControl';
import { trackEvent } from '../../../shared/analytics/trackEvent';
import { useTelegram } from '../../../shared/telegram/useTelegram';
import FitControls from './FitControls';
import FitResultsCard from './FitResultsCard';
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

const MODE_OPTIONS: readonly { id: FitMode; label: string }[] = [
  { id: 'basic', label: 'Базовый' },
  { id: 'pro', label: 'Pro' },
];

/**
 * «Подбор размера» tab: discipline pills, basic / Pro toggle, garage profiles,
 * the symmetric measurement card, the one-tap controls and the results card.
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

  const selectMode = (next: FitMode) => {
    setMode(next);
    if (next === 'pro') trackEvent('pro_mode_opened');
  };

  return (
    <div className="space-y-3">
      <SegmentedControl
        options={DISCIPLINE_OPTIONS}
        value={profile.discipline}
        ariaLabel="Дисциплина"
        onChange={(next) => {
          hapticSelection();
          onChange({ ...profile, discipline: next });
        }}
      />

      <SegmentedControl
        options={MODE_OPTIONS}
        value={mode}
        ariaLabel="Режим подбора"
        size="sm"
        onChange={selectMode}
      />

      <GarageProfileBar profile={profile} onApply={onChange} />

      <MeasurementsCard profile={profile} mode={mode} onChange={onChange} />
      <FitControls profile={profile} mode={mode} onChange={onChange} />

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
