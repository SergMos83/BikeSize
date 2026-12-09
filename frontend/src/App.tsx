import { useCallback, useEffect, useMemo, useState } from 'react';
import RiderInputForm from './modules/geometry/components/RiderInputForm';
import FitResultView from './modules/geometry/components/FitResultView';
import CompareBikesView from './modules/geometry/components/CompareBikesView';
import SupportFooter from './modules/payments/components/SupportFooter';
import { calculateRiderFit, type FitResult } from './modules/geometry/math/calculator';
import type { MatchedBike, RiderProfile } from './modules/geometry/types/geometry.types';
import { API_URL } from './shared/config/appConfig';

const MATCH_URL = `${API_URL}/api/v1/geometry/match`;
const CARD_URL = `${API_URL}/api/v1/geometry/dream-card`;

const INITIAL_PROFILE: RiderProfile = {
  discipline: 'gravel',
  heightCm: 178,
  inseamCm: 83,
  isInseamEstimated: false,
};

/** Top-level navigation tabs. */
const TABS: { id: 'fit' | 'compare'; label: string }[] = [
  { id: 'fit', label: 'Подбор по телу' },
  { id: 'compare', label: 'Справочник и Сравнение' },
];

/** Raw snake_case bike row from `POST /match`. */
interface RawMatchedBike {
  id: string; brand: string; model: string; size_label: string;
  stack_mm: number; reach_mm: number; ett_mm: number;
  stack_diff_mm: number; reach_diff_mm: number; fit_score: number; badges: string[];
}

/** Maps a snake_case row onto the camelCase `MatchedBike` contract. */
function toMatchedBike(b: RawMatchedBike): MatchedBike {
  return {
    id: b.id, brand: b.brand, model: b.model, sizeLabel: b.size_label,
    stackMm: b.stack_mm, reachMm: b.reach_mm, ettMm: b.ett_mm,
    stackDiffMm: b.stack_diff_mm, reachDiffMm: b.reach_diff_mm,
    fitScore: b.fit_score, badges: b.badges ?? [],
  };
}

/** Maps fit output onto the `MatchRequest` payload. */
function buildMatchPayload(profile: RiderProfile, result: FitResult) {
  return {
    discipline: profile.discipline,
    height_cm: profile.heightCm,
    inseam_cm: profile.isInseamEstimated ? 0 : profile.inseamCm,
    target_stack_mm: result.targetStackMm,
    target_reach_mm: result.targetReachMm,
  };
}

/** Maps fit output onto the `DreamCardRequest` payload. */
function buildCardPayload(profile: RiderProfile, result: FitResult, topMatch?: MatchedBike) {
  const inseamCm =
    profile.isInseamEstimated || profile.inseamCm <= 0
      ? Math.round(profile.heightCm * 0.46)
      : profile.inseamCm;
  return {
    discipline: profile.discipline,
    height_cm: Math.round(profile.heightCm),
    inseam_cm: inseamCm,
    recommended_size: result.recommendedSizeLabel,
    target_stack_mm: result.targetStackMm,
    target_reach_mm: result.targetReachMm,
    saddle_height_mm: result.saddleHeightMm,
    popular_bike_name: topMatch
      ? `${topMatch.brand} ${topMatch.model} (${topMatch.sizeLabel})`
      : null,
  };
}

/** Saves the rendered PNG via an anchor download with a webview fallback. */
function saveBlob(blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'dream-bike.png';
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  try {
    window.open(url, '_blank');
  } catch {
    /* webview blocked the fallback; anchor download already fired */
  }
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export default function App() {
  const [profile, setProfile] = useState<RiderProfile>(INITIAL_PROFILE);
  const [activeTab, setActiveTab] = useState<'fit' | 'compare'>('fit');
  const result = useMemo(() => calculateRiderFit(profile), [profile]);
  const [matches, setMatches] = useState<MatchedBike[]>([]);
  const [isLoadingMatches, setIsLoadingMatches] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);

  // Debounced 400 ms fetch of real frames; fails silently to [] when offline.
  useEffect(() => {
    const controller = new AbortController();
    setIsLoadingMatches(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(MATCH_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(buildMatchPayload(profile, result)),
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as { matches?: RawMatchedBike[] };
        setMatches((data.matches ?? []).map(toMatchedBike));
      } catch {
        if (!controller.signal.aborted) setMatches([]);
      } finally {
        if (!controller.signal.aborted) setIsLoadingMatches(false);
      }
    }, 400);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [profile, result]);

  const handleShareDreamBike = useCallback(async () => {
    setIsSharing(true);
    setShareError(null);
    try {
      const res = await fetch(CARD_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildCardPayload(profile, result, matches[0])),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      saveBlob(await res.blob());
    } catch {
      setShareError('Не удалось подготовить карточку. Попробуйте позже.');
    } finally {
      setIsSharing(false);
    }
  }, [profile, result, matches]);

  return (
    <div className="mx-auto min-h-screen w-full max-w-md space-y-4 bg-slate-100 px-4 py-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-black tracking-tight text-slate-900">
          Велогараж • Подбор рамы
        </h1>
        <p className="text-sm text-slate-600">
          Введите мерки — подберем размер рамы, стек и вынос
        </p>
      </header>

      <nav className="grid grid-cols-2 gap-2 rounded-xl bg-slate-200 p-1">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-lg px-2 py-1.5 text-xs font-bold ${
              activeTab === tab.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {activeTab === 'fit' ? (
        <>
          <RiderInputForm value={profile} onChange={setProfile} />

          <FitResultView
            profile={profile}
            result={result}
            matches={matches}
            isLoadingMatches={isLoadingMatches}
            onShareDreamBike={handleShareDreamBike}
            isSharing={isSharing}
            shareError={shareError}
          />
        </>
      ) : (
        <CompareBikesView apiUrl={API_URL} riderResult={result} />
      )}

      <SupportFooter />
    </div>
  );
}
