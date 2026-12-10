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

/** Small SVG guide: standing figure against a wall, book at the crotch level. */
function BookGuide() {
  return (
    <svg viewBox="0 0 220 110" className="h-auto w-full text-ink" role="img" aria-label="Схема замера инсима с книгой">
      <line x1="8" y1="102" x2="212" y2="102" stroke="currentColor" strokeOpacity="0.45" strokeWidth="2" />
      <line x1="18" y1="8" x2="18" y2="102" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2" strokeDasharray="4 3" />

      <circle cx="120" cy="18" r="7" fill="none" stroke="currentColor" strokeOpacity="0.7" strokeWidth="2" />
      <polyline
        points="120,25 120,52 106,102"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.7"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <polyline points="120,52 132,102" fill="none" stroke="currentColor" strokeOpacity="0.7" strokeWidth="2.6" />

      <rect x="100" y="60" width="44" height="6" rx="1.5" fill="#2E8BE6" fillOpacity="0.85" />
      <line x1="96" y1="63" x2="146" y2="63" stroke="#2E8BE6" strokeOpacity="0.5" strokeWidth="1" strokeDasharray="3 3" />

      <line x1="70" y1="102" x2="70" y2="63" stroke="#2E8BE6" strokeWidth="1.6" strokeDasharray="4 3" />
      <line x1="66" y1="102" x2="74" y2="102" stroke="#2E8BE6" strokeWidth="1.6" />
      <line x1="66" y1="63" x2="74" y2="63" stroke="#2E8BE6" strokeWidth="1.6" />
      <text x="76" y="88" fill="currentColor" fillOpacity="0.65" fontSize="9">
        инсим
      </text>
    </svg>
  );
}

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
        <BookGuide />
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
