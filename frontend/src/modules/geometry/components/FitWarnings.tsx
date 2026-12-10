import type { Discipline, FitWarningCode } from '../types/geometry.types';
import type { FitResult } from '../math/calculator';
import { TOE_OVERLAP_TERM } from '../math/fitTerms';

/** Russian copy for every advisory code (no English jargon). */
export const WARNING_TEXT: Record<FitWarningCode, string> = {
  EXTREME_HEIGHT:
    'Нестандартный рост: может потребоваться кастомный подбор выноса и подседельного штыря',
  DISPROPORTION_REACH_PRIORITY:
    'Диспропорция: рама выбрана по длине (рич), высоту руля компенсируйте кольцами под вынос',
  ESTIMATED_INSEAM: 'Расчет по среднему инсиму (46% от роста) — уточните мерку для точности',
  ANOMALY_PROPORTIONS: '',
};

/**
 * Easter egg banner for extreme (Velomutant / Slenderman) proportions.
 * It replaces the dry «диспропорция» chip instead of stacking another warning.
 */
export const ANOMALY_BANNER_TEXT = {
  ru: 'Обнаружены пропорции веломутанта / Слендермена. Расчёт выполнен, но раму придётся варить на заказ',
  en: 'Velomutant / Slenderman proportions detected. Calculated, though you may need a custom-welded frame',
} as const;

/** Codes hidden while the playful banner already explains the disproportion. */
const BANNER_CODES: FitWarningCode[] = ['DISPROPORTION_REACH_PRIORITY', 'ANOMALY_PROPORTIONS'];

/**
 * Advisory chips: warnings first, then the toe overlap status.
 *
 * Extreme proportions swap the dry «диспропорция» chips for the playful
 * «веломутант / Слендермен» banner. The «На МТБ этот эффект не критичен»
 * reassurance is shown for MTB only — on `road` / `gravel` the banner ends with
 * the plain warning sentence.
 */
export function FitWarnings({ result, discipline }: { result: FitResult; discipline?: Discipline }) {
  const suppressed = result.isAnomaly ? BANNER_CODES : ['ANOMALY_PROPORTIONS'];
  const warnings = result.warnings.filter(
    (code) => code in WARNING_TEXT && !suppressed.includes(code),
  );
  if (warnings.length === 0 && !result.toeOverlapRisk && !result.isAnomaly) return null;

  return (
    <div className="space-y-1.5">
      {result.isAnomaly ? (
        <p className="rounded-lg border-l-2 border-amber-500 bg-soft px-2.5 py-1.5 text-[10px] font-semibold leading-snug text-ink">
          <span aria-hidden="true">🦑 </span>
          {ANOMALY_BANNER_TEXT.ru}
        </p>
      ) : null}
      {warnings.map((code) => (
        <p
          key={code}
          className="rounded-lg border-l-2 border-accent bg-soft px-2.5 py-1.5 text-[10px] leading-snug text-ink"
        >
          {WARNING_TEXT[code]}
        </p>
      ))}
      {result.toeOverlapRisk ? (
        <p className="rounded-lg border-l-2 border-rose-500 bg-soft px-2.5 py-1.5 text-[10px] leading-snug text-ink">
          <span className="font-semibold">{TOE_OVERLAP_TERM}:</span> носок может касаться
          переднего колеса на малой скорости.
          {discipline === 'mtb' ? ' На МТБ этот эффект не критичен' : ''}
        </p>
      ) : null}
    </div>
  );
}

export default FitWarnings;
