import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AppHeader from './modules/geometry/components/AppHeader';
import BodyFitTab from './modules/geometry/components/BodyFitTab';
import CompareTab from './modules/geometry/components/CompareTab';
import FolderTabs from './modules/geometry/components/FolderTabs';
import StickySummaryBar from './modules/geometry/components/StickySummaryBar';
import SupportFooter from './modules/payments/components/SupportFooter';
import { RESULTS_ID } from './modules/geometry/components/FitResultsCard';
import { useBikeMatches } from './modules/geometry/hooks/useBikeMatches';
import { calculateRiderFit } from './modules/geometry/math/calculator';
import type { FrameFilter } from './modules/geometry/services/frameIndex';
import {
  loadCompareSlots,
  saveCompareSlots,
  type CompareSlots,
} from './modules/geometry/services/compareSlots';
import type { MatchedBike, RiderProfile } from './modules/geometry/types/geometry.types';
import { trackEvent } from './shared/analytics/trackEvent';
import { sanitizeUrl, trackHit } from './shared/analytics/metrika';
import { useCalcUsedGoal } from './shared/analytics/useCalcUsedGoal';
import { useTheme } from './shared/theme/useTheme';

const INITIAL_PROFILE: RiderProfile = {
  discipline: 'gravel',
  heightCm: 178,
  inseamCm: 83,
  isInseamEstimated: false,
};

/** Top-level navigation tabs of the mini app. */
type TabId = 'fit' | 'compare';

const TABS: readonly { id: TabId; label: string }[] = [
  { id: 'fit', label: 'Подбор размера' },
  { id: 'compare', label: 'База и сравнение' },
];

export default function App() {
  const { theme, toggle } = useTheme();
  const [profile, setProfile] = useState<RiderProfile>(INITIAL_PROFILE);
  const [activeTab, setActiveTab] = useState<TabId>('fit');
  /** Lifted compare slots: both bikes, contour flags and the active slot. */
  const [slots, setSlots] = useState<CompareSlots>(() => loadCompareSlots());
  /** Filter chip requested by the Body Fit tab (`mine` from «посмотреть все»). */
  const [compareFilter, setCompareFilter] = useState<FrameFilter>('all');

  const result = useMemo(() => calculateRiderFit(profile), [profile]);
  const { matches, isLoadingMatches } = useBikeMatches(profile, result);

  // Anonymous `calc_used` goal, debounced 2 500 ms after the last input change.
  useCalcUsedGoal(profile);

  // `app_open`: once per launch (the ref survives StrictMode's double effect).
  const appOpenTracked = useRef(false);
  useEffect(() => {
    if (appOpenTracked.current) return;
    appOpenTracked.current = true;
    trackEvent('app_open');
  }, []);

  // Session-scoped mirror of the compare slots (tab switches keep both bikes).
  useEffect(() => {
    saveCompareSlots(slots);
  }, [slots]);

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

  /** Jumps to the catalog tab with the tapped top-3 bike in the blue slot. */
  const openBike = useCallback(
    (bike: MatchedBike) => {
      setSlots((prev) => ({ ...prev, blueId: bike.id, activeSlot: 'blue' }));
      setCompareFilter('all');
      selectTab('compare');
    },
    [selectTab],
  );

  const openCatalog = useCallback(() => {
    setCompareFilter('mine');
    selectTab('compare');
  }, [selectTab]);

  return (
    <div className="safe-top mx-auto w-full max-w-md space-y-3 px-4 pb-24">
      <AppHeader theme={theme} onToggleTheme={toggle} />

      <FolderTabs tabs={TABS} value={activeTab} ariaLabel="Раздел приложения" onChange={selectTab} />

      {activeTab === 'fit' ? (
        <BodyFitTab
          profile={profile}
          result={result}
          matches={matches}
          isLoadingMatches={isLoadingMatches}
          onChange={setProfile}
          onSelectMatch={openBike}
          onOpenCatalog={openCatalog}
        />
      ) : (
        <CompareTab
          riderProfile={profile}
          riderResult={result}
          slots={slots}
          onSlotsChange={setSlots}
          initialFilter={compareFilter}
        />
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
