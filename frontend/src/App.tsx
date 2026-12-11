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

/** State handed to the catalog tab when the rider jumps from the results card. */
interface ComparePreset {
  /** Frame preselected in the blue slot (`null` keeps the default). */
  frameId: string | null;
  /** Filter chip, «Под мой рост» for the «посмотреть все» link. */
  filter: FrameFilter;
}

export default function App() {
  const { theme, toggle } = useTheme();
  const [profile, setProfile] = useState<RiderProfile>(INITIAL_PROFILE);
  const [activeTab, setActiveTab] = useState<TabId>('fit');
  const [preset, setPreset] = useState<ComparePreset>({ frameId: null, filter: 'all' });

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

  /** Jumps to the catalog tab with a prepared preset (bike / filter chip). */
  const openCompare = useCallback(
    (next: ComparePreset) => {
      setPreset(next);
      selectTab('compare');
    },
    [selectTab],
  );

  const openBike = useCallback(
    (bike: MatchedBike) => openCompare({ frameId: bike.id, filter: 'all' }),
    [openCompare],
  );

  const openCatalog = useCallback(
    () => openCompare({ frameId: null, filter: 'mine' }),
    [openCompare],
  );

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
          initialFrameId={preset.frameId}
          initialFilter={preset.filter}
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
