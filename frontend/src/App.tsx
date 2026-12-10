import { useCallback, useMemo, useState } from 'react';
import AppHeader from './modules/geometry/components/AppHeader';
import BodyFitTab from './modules/geometry/components/BodyFitTab';
import CompareTab from './modules/geometry/components/CompareTab';
import StickySummaryBar from './modules/geometry/components/StickySummaryBar';
import SupportFooter from './modules/payments/components/SupportFooter';
import { useBikeMatches } from './modules/geometry/hooks/useBikeMatches';
import { calculateRiderFit } from './modules/geometry/math/calculator';
import type { RiderProfile } from './modules/geometry/types/geometry.types';
import { trackEvent } from './shared/analytics/trackEvent';
import { sanitizeUrl, trackHit } from './shared/analytics/metrika';
import { useCalcUsedGoal } from './shared/analytics/useCalcUsedGoal';
import { useTheme } from './shared/theme/useTheme';
import SegmentedControl from './shared/ui/SegmentedControl';

const INITIAL_PROFILE: RiderProfile = {
  discipline: 'gravel',
  heightCm: 178,
  inseamCm: 83,
  isInseamEstimated: false,
};

/** Top-level navigation tabs of the mini app. */
type TabId = 'fit' | 'compare';

const TABS: readonly { id: TabId; label: string }[] = [
  { id: 'fit', label: 'Подбор по телу' },
  { id: 'compare', label: 'Сравнение рам' },
];

/** DOM id of the results card the sticky summary bar scrolls to. */
const RESULTS_ID = 'fit-results';

export default function App() {
  const { theme, toggle } = useTheme();
  const [profile, setProfile] = useState<RiderProfile>(INITIAL_PROFILE);
  const [activeTab, setActiveTab] = useState<TabId>('fit');

  const result = useMemo(() => calculateRiderFit(profile), [profile]);
  const { matches, dreamBike, isLoadingMatches } = useBikeMatches(profile, result);

  // Anonymous `calc_used` goal, debounced 2 500 ms after the last input change.
  useCalcUsedGoal(profile);

  /**
   * SPA navigation: a sanitized virtual pageview (origin + path only — the
   * Telegram `#tgWebAppData` hash is dropped by `sanitizeUrl`) plus the
   * `compare_tab_opened` goal.
   */
  const selectTab = useCallback((tab: TabId) => {
    setActiveTab(tab);
    trackHit(tab === 'compare' ? `${sanitizeUrl()}?tab=compare` : sanitizeUrl());
    if (tab === 'compare') trackEvent('compare_tab_opened');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return (
    <div className="safe-top mx-auto w-full max-w-md space-y-3 px-4 pb-24">
      <AppHeader theme={theme} onToggleTheme={toggle} />

      <SegmentedControl
        options={TABS}
        value={activeTab}
        ariaLabel="Раздел приложения"
        onChange={selectTab}
      />

      {activeTab === 'fit' ? (
        <BodyFitTab
          profile={profile}
          result={result}
          matches={matches}
          dreamBike={dreamBike}
          isLoadingMatches={isLoadingMatches}
          onChange={setProfile}
        />
      ) : (
        <CompareTab riderResult={result} />
      )}

      <SupportFooter />

      {activeTab === 'fit' ? (
        <StickySummaryBar
          sizeLabel={result.recommendedSizeLabel}
          stackMm={result.targetStackMm}
          reachMm={result.targetReachMm}
          targetId={RESULTS_ID}
        />
      ) : null}
    </div>
  );
}
