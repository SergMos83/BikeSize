export interface HowToMeasureModalProps {
  open: boolean;
  onClose: () => void;
}

const STEPS = [
  'Встаньте спиной к стене, пятки вместе и прижаты к плинтусу.',
  'Зажмите книгу (или уровень) между ног и подтяните ее вверх до упора — как будто садитесь на седло.',
  'Попросите помощника измерить расстояние от пола до верхнего края книги.',
  'Запишите результат в сантиметрах — это и есть инсим (длина ноги по внутренней стороне).',
];

/** «? Как измерить с книгой» — modal instructions for the inseam measurement. */
export function HowToMeasureModal({ open, onClose }: HowToMeasureModalProps) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Как измерить инсим с книгой"
      onClick={onClose}
    >
      <div
        className="safe-bottom w-full max-w-md space-y-3 rounded-2xl bg-card p-4 ring-1 ring-line"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-sm font-bold text-ink">Как измерить инсим с книгой</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="flex h-7 w-7 items-center justify-center rounded-full bg-soft text-xs font-bold text-muted ring-1 ring-line"
          >
            ✕
          </button>
        </div>
        <ol className="space-y-2">
          {STEPS.map((step, index) => (
            <li key={step} className="flex gap-2 text-[11px] leading-snug text-muted">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-white">
                {index + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
        <p className="rounded-xl bg-soft px-3 py-2 text-[10px] leading-snug text-muted">
          Если измерить нечем — включите «Не знаю длину ног (инсим)»: посчитаем по среднему
          коэффициенту 46% от роста и честно предупредим об этом.
        </p>
        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white active:opacity-90"
        >
          Понятно
        </button>
      </div>
    </div>
  );
}

export default HowToMeasureModal;
