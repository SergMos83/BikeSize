import type { FitWarningCode, MatchedBike, RiderProfile } from '../types/geometry.types';
import type { FitResult } from '../math/calculator';
import { BikeSvgVisualizer } from './BikeSvgVisualizer';
import { useTelegram } from '../../../shared/telegram/useTelegram';

/** Props for the fit result card. */
export interface FitResultViewProps {
  profile: RiderProfile;
  result: FitResult;
  matches: MatchedBike[];
  isLoadingMatches?: boolean;
  onShareDreamBike?: () => void;
  isSharing?: boolean;
  shareError?: string | null;
}

const WARNING_TEXT: Record<FitWarningCode, string> = {
  EXTREME_HEIGHT:
    'Нестандартный рост: может потребоваться кастомный подбор выноса и подседела',
  DISPROPORTION_REACH_PRIORITY:
    'Диспропорция: рама выбрана по длине (Reach), высоту руля скорректируйте кольцами',
  ESTIMATED_INSEAM: 'Расчет по среднему инсиму (46% от роста)',
};

const TOE_OVERLAP_TEXT =
  'Возможен Toe Overlap (касание носком переднего колеса на малых скоростях)';

interface MetricProps {
  label: string;
  value: string;
  note?: string;
}

function Metric({ label, value, note }: MetricProps) {
  return (
    <div className="rounded-xl bg-slate-50 px-3 py-2.5">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="text-lg font-bold tabular-nums text-slate-900">{value}</p>
      {note ? <p className="text-xs text-slate-500">{note}</p> : null}
    </div>
  );
}

/** Prefixes a delta with an explicit "+" when positive / zero. */
const signed = (v: number) => `${v >= 0 ? '+' : ''}${v}`;

/** One matched frame with fit score, deltas and expert badges. */
function MatchCard({ bike }: { bike: MatchedBike }) {
  const stack = `${bike.stackMm} мм (${signed(bike.stackDiffMm)})`;
  const reach = `${bike.reachMm} мм (${signed(bike.reachDiffMm)})`;
  return (
    <li className="space-y-1.5 rounded-xl bg-slate-50 px-3 py-2.5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold text-slate-900">
          {bike.brand} {bike.model} ({bike.sizeLabel})
        </p>
        <span className="shrink-0 rounded-lg bg-blue-600 px-2 py-1 text-xs font-bold text-white">
          {bike.fitScore}% совпадение
        </span>
      </div>
      <p className="text-xs text-slate-500">
        Stack {stack} • Reach {reach}
      </p>
      {bike.badges.length > 0 ? (
        <div className="flex flex-wrap gap-1">
          {bike.badges.map((badge) => (
            <span
              key={badge}
              className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200"
            >
              {badge}
            </span>
          ))}
        </div>
      ) : null}
    </li>
  );
}

/** Recommended size, key metrics, matched bikes, warnings and actions. */
export function FitResultView({
  profile,
  result,
  matches,
  isLoadingMatches = false,
  onShareDreamBike,
  isSharing = false,
  shareError,
}: FitResultViewProps) {
  const { openTirePressureCalculator } = useTelegram();
  const warnings = result.warnings.filter((code) => code in WARNING_TEXT);

  return (
    <section className="space-y-4">
      <div className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-slate-200">
        <BikeSvgVisualizer
          stackMm={result.targetStackMm}
          reachMm={result.targetReachMm}
          saddleHeightMm={result.saddleHeightMm}
          crankLengthMm={result.crankLengthMm}
          discipline={profile.discipline}
        />
      </div>

      <div className="space-y-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Рекомендуемый размер рамы
          </p>
          <p className="text-3xl font-black leading-tight text-blue-600">
            {result.recommendedSizeLabel}
          </p>
          {result.secondarySizeLabel ? (
            <p className="mt-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs leading-snug text-amber-800 ring-1 ring-amber-200">
              Между размерами: также подойдет {result.secondarySizeLabel} — меньше для
              маневренности, больше для стабильности
            </p>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Metric label="Stack" value={`${result.targetStackMm} мм`} />
          <Metric label="Reach" value={`${result.targetReachMm} мм`} />
          <Metric label="Высота седла" value={`${result.saddleHeightMm} мм`} />
          <Metric
            label="Шатуны / Вынос"
            value={`${result.crankLengthMm} мм`}
            note={`${result.stemRangeMm[0]}–${result.stemRangeMm[1]} мм`}
          />
        </div>

        {warnings.length > 0 || result.toeOverlapRisk ? (
          <div className="space-y-1.5">
            {warnings.map((code) => (
              <p
                key={code}
                className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs leading-snug text-slate-700"
              >
                {WARNING_TEXT[code]}
              </p>
            ))}
            {result.toeOverlapRisk ? (
              <p className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs leading-snug text-rose-700 ring-1 ring-rose-200">
                {TOE_OVERLAP_TEXT}
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="space-y-2 border-t border-slate-100 pt-2">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Подходящие модели по вашей геометрии
          </p>
          {isLoadingMatches ? (
            <p className="text-sm text-slate-500">Подбираем рамы из базы...</p>
          ) : matches.length === 0 ? (
            <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-500 ring-1 ring-slate-200">
              В базе пока нет точных совпадений под ваши параметры — используйте целевые
              Stack и Reach выше для поиска рамы
            </div>
          ) : (
            <ul className="space-y-2">
              {matches.map((bike) => (
                <MatchCard key={bike.id} bike={bike} />
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={onShareDreamBike}
            disabled={!onShareDreamBike || isSharing}
            className="w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition active:bg-blue-700 disabled:opacity-50"
          >
            {isSharing ? 'Готовим карточку…' : '✨ Карточка „Байк мечты“'}
          </button>
          {shareError ? (
            <p className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs leading-snug text-rose-700 ring-1 ring-rose-200">
              {shareError}
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => openTirePressureCalculator(profile.discipline)}
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition active:bg-slate-50"
          >
            Рассчитать давление в шинах для этого байка
          </button>
        </div>
      </div>
    </section>
  );
}

export default FitResultView;
