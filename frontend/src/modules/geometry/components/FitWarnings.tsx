import type { FitWarningCode } from '../types/geometry.types';
import type { FitResult } from '../math/calculator';
import { TOE_OVERLAP_TERM } from '../math/fitTerms';

/** Russian copy for every advisory code (no English jargon). */
export const WARNING_TEXT: Record<FitWarningCode, string> = {
  EXTREME_HEIGHT:
    'Нестандартный рост: может потребоваться кастомный подбор выноса и подседельного штыря',
  DISPROPORTION_REACH_PRIORITY:
    'Диспропорция: рама выбрана по длине (рич), высоту руля компенсируйте кольцами под вынос',
  ESTIMATED_INSEAM: 'Расчет по среднему инсиму (46% от роста) — уточните мерку для точности',
};

/** Advisory chips: warnings first, then the toe overlap status. */
export function FitWarnings({ result }: { result: FitResult }) {
  const warnings = result.warnings.filter((code) => code in WARNING_TEXT);
  if (warnings.length === 0 && !result.toeOverlapRisk) return null;

  return (
    <div className="space-y-1.5">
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
          переднего колеса на малой скорости. На МТБ этот эффект не критичен
        </p>
      ) : null}
    </div>
  );
}

export default FitWarnings;
