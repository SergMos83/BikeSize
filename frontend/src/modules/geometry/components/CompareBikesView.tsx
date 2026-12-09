import { useEffect, useState } from 'react';
import BikeSvgVisualizer from './BikeSvgVisualizer';
import { compareTwoFrames, explainFrame } from '../math/comparator';
import type { FitResult } from '../math/calculator';
import type { CatalogFrame, Discipline } from '../types/geometry.types';

/** Props for the catalog / comparison screen. */
export interface CompareBikesViewProps {
  apiUrl: string;
  riderResult: FitResult;
}

type Mode = 'explain' | 'compare';

/** Raw snake_case frame row from `GET /frames`. */
interface RawCatalogFrame {
  id: string; brand: string; model: string; discipline: Discipline;
  size_label: string; stack_mm: number; reach_mm: number; ett_mm: number;
  claimed_min_height_cm?: number | null; claimed_max_height_cm?: number | null;
  sta_deg?: number | null; hta_deg?: number | null;
}

/** Maps a snake_case row onto the camelCase `CatalogFrame` contract. */
function toCatalogFrame(f: RawCatalogFrame): CatalogFrame {
  return {
    id: f.id, brand: f.brand, model: f.model, discipline: f.discipline,
    sizeLabel: f.size_label, stackMm: f.stack_mm, reachMm: f.reach_mm, ettMm: f.ett_mm,
    claimedMinHeightCm: f.claimed_min_height_cm ?? null,
    claimedMaxHeightCm: f.claimed_max_height_cm ?? null,
    staDeg: f.sta_deg ?? null, htaDeg: f.hta_deg ?? null,
  };
}

const MODE_LABEL: Record<Mode, string> = {
  explain: 'Поясни за раму',
  compare: 'Сравнить два байка',
};

/** Saddle height derived from stack when no rider profile is applied. */
const saddleFor = (frame: CatalogFrame) => Math.round(frame.stackMm * 1.25);

interface FrameSelectProps {
  label: string; value: string; frames: CatalogFrame[];
  onChange: (id: string) => void;
}

/** Labelled native select over the loaded catalog. */
function FrameSelect({ label, value, frames, onChange }: FrameSelectProps) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-medium text-slate-500">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900"
      >
        {frames.map((f) => (
          <option key={f.id} value={f.id}>
            {`${f.brand} ${f.model} (${f.sizeLabel}) — ${f.discipline}`}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Frame drawing card; `secondary` adds the orange comparison overlay. */
function BikeCard({ primary, secondary }: { primary: CatalogFrame; secondary?: CatalogFrame }) {
  return (
    <div className="rounded-2xl bg-white p-3 shadow-sm">
      <BikeSvgVisualizer
        stackMm={primary.stackMm} reachMm={primary.reachMm}
        saddleHeightMm={saddleFor(primary)} crankLengthMm={172.5}
        discipline={primary.discipline}
        secondaryFrame={
          secondary
            ? { stackMm: secondary.stackMm, reachMm: secondary.reachMm, label: secondary.model }
            : undefined
        }
      />
    </div>
  );
}

export default function CompareBikesView({ apiUrl, riderResult }: CompareBikesViewProps) {
  const [frames, setFrames] = useState<CatalogFrame[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>('explain');
  const [frameAId, setFrameAId] = useState('');
  const [frameBId, setFrameBId] = useState('');
  const [applyRider, setApplyRider] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);
    (async () => {
      try {
        const target = `${apiUrl}/api/v1/geometry/frames`;
        const res = await fetch(target, { signal: controller.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as RawCatalogFrame[] | { frames?: RawCatalogFrame[] };
        const mapped = (Array.isArray(data) ? data : (data.frames ?? [])).map(toCatalogFrame);
        setFrames(mapped);
        setFrameAId(mapped[0]?.id ?? '');
        setFrameBId(mapped[1]?.id ?? mapped[0]?.id ?? '');
      } catch {
        if (!controller.signal.aborted) setError('Не удалось загрузить каталог рам.');
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    })();
    return () => controller.abort();
  }, [apiUrl]);

  const frameA = frames.find((f) => f.id === frameAId) ?? frames[0];
  const frameB = frames.find((f) => f.id === frameBId) ?? frames[0];
  const info = frameA ? explainFrame(frameA) : null;
  const comp =
    frameA && frameB
      ? compareTwoFrames(frameA, frameB, applyRider ? riderResult : undefined)
      : null;
  const claimedHint =
    frameA && frameA.claimedMinHeightCm !== null && frameA.claimedMaxHeightCm !== null
      ? `(бренд заявляет ${frameA.claimedMinHeightCm}–${frameA.claimedMaxHeightCm} см)`
      : '';

  return (
    <section className="space-y-3">
      <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-200 p-1">
        {(['explain', 'compare'] as Mode[]).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setMode(item)}
            className={`rounded-lg px-2 py-1.5 text-xs font-bold ${
              mode === item ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            {MODE_LABEL[item]}
          </button>
        ))}
      </div>

      {isLoading && <p className="text-sm text-slate-500">Загрузка каталога…</p>}
      {error && <p className="text-sm font-medium text-red-600">{error}</p>}
      {!isLoading && !error && !frameA && (
        <p className="text-sm text-slate-500">В каталоге пока нет рам.</p>
      )}

      {frameA && info && mode === 'explain' && (
        <div className="space-y-3">
          <FrameSelect label="Рама" value={frameAId} frames={frames} onChange={setFrameAId} />
          <BikeCard primary={frameA} />
          <div className="space-y-2 rounded-2xl bg-white p-3 shadow-sm">
            <p className="text-xs font-medium text-slate-500">Реальный рост по геометрии</p>
            <p className="text-lg font-bold text-slate-900">
              {info.realHeightRangeCm[0]}–{info.realHeightRangeCm[1]} см
              {claimedHint && (
                <span className="ml-1 text-sm font-medium text-slate-500">{claimedHint}</span>
              )}
            </p>
            <p className="text-sm text-slate-700">
              <span className="font-semibold">Характер посадки (STR {info.strRatio}):</span>{' '}
              {info.postureVerdict}
            </p>
            <p className="rounded-full bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200">
              {info.marketingNote}
            </p>
          </div>
        </div>
      )}

      {frameA && frameB && comp && mode === 'compare' && (
        <div className="space-y-3">
          <FrameSelect label="Байк А (Синий)" value={frameAId} frames={frames} onChange={setFrameAId} />
          <FrameSelect label="Байк Б (Оранжевый)" value={frameBId} frames={frames} onChange={setFrameBId} />
          <button
            type="button"
            onClick={() => setApplyRider((prev) => !prev)}
            className={`w-full rounded-xl px-3 py-2 text-sm font-bold ${
              applyRider ? 'bg-blue-600 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200'
            }`}
          >
            Примерить на себя
          </button>
          <BikeCard primary={frameA} secondary={frameB} />
          <div className="space-y-2 rounded-2xl bg-white p-3 shadow-sm">
            <p className="text-sm text-slate-700">{comp.feelVerdict}</p>
            {applyRider && comp.riderFitVerdict && (
              <p className="rounded-xl bg-blue-600 px-3 py-2 text-sm font-semibold text-white">
                {comp.riderFitVerdict}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
