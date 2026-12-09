import { useState } from 'react';
import type { Discipline, Flexibility, RiderProfile } from '../types/geometry.types';
import { useTelegram } from '../../../shared/telegram/useTelegram';

/** Props for the rider profile form. */
export interface RiderInputFormProps {
  value: RiderProfile;
  onChange: (next: RiderProfile) => void;
}

const DISCIPLINES: { id: Discipline; label: string }[] = [
  { id: 'road', label: 'Шоссе' },
  { id: 'gravel', label: 'Гревел' },
  { id: 'mtb', label: 'МТБ' },
];

const FLEX_OPTIONS: { id: Flexibility; label: string }[] = [
  { id: 'low', label: 'Не достаю до пола' },
  { id: 'medium', label: 'Достаю пальцами' },
  { id: 'high', label: 'Кладу ладони' },
];

const INSEAM_HINT =
  'Встаньте спиной к стене, зажмите книгу между ног и измерьте от пола до корешка';

const SLIDER =
  'h-2 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-blue-600 disabled:cursor-not-allowed disabled:opacity-40';

interface RangeFieldProps {
  id: string;
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  badge: string;
  hint?: string;
  disabled?: boolean;
  onChange: (next: number) => void;
}

function RangeField(props: RangeFieldProps) {
  const { id, label, min, max, step, value, badge, hint, disabled, onChange } = props;
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium text-slate-700">
          {label}
        </label>
        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-sm font-semibold tabular-nums text-slate-900">
          {badge}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
        className={SLIDER}
      />
      {hint ? <p className="text-xs leading-snug text-slate-500">{hint}</p> : null}
    </div>
  );
}

/** Rider anthropometry form with discipline tabs and a collapsible Pro-mode block. */
export function RiderInputForm({ value, onChange }: RiderInputFormProps) {
  const { hapticSelection } = useTelegram();
  const [proOpen, setProOpen] = useState(false);

  const patch = (next: Partial<RiderProfile>) => onChange({ ...value, ...next });
  const estimatedInseamCm = Math.round(value.heightCm * 0.46);
  const armSpanCm = value.armSpanCm;
  const shoeSizeEu = value.shoeSizeEu ?? 40;
  const setShoe = (next: number) => {
    if (Number.isNaN(next)) return;
    patch({ shoeSizeEu: Math.min(48, Math.max(35, Math.round(next))) });
  };

  return (
    <section className="space-y-5 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
        {DISCIPLINES.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              hapticSelection();
              patch({ discipline: item.id });
            }}
            aria-pressed={value.discipline === item.id}
            className={`rounded-lg px-2 py-2 text-sm font-semibold transition ${
              value.discipline === item.id ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <RangeField id="rider-height" label="Рост" min={140} max={215} step={1}
        value={value.heightCm} badge={`${Math.round(value.heightCm)} см`}
        onChange={(next) => patch({ heightCm: next })} />

      <RangeField id="rider-inseam" label="Инсим (длина ноги по внутренней стороне)"
        min={60} max={105} step={0.5} value={value.inseamCm} hint={INSEAM_HINT}
        badge={value.isInseamEstimated ? `${estimatedInseamCm} см` : `${value.inseamCm} см`}
        disabled={value.isInseamEstimated} onChange={(next) => patch({ inseamCm: next })} />

      <label className="flex cursor-pointer items-start gap-2 text-sm text-slate-700">
        <input type="checkbox" checked={value.isInseamEstimated}
          onChange={(event) => patch({ isInseamEstimated: event.target.checked })}
          className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-blue-600" />
        <span>
          Я не знаю свой инсим
          {value.isInseamEstimated ? (
            <span className="ml-1 text-slate-500">
              — берем усредненные {estimatedInseamCm} см (46% роста)
            </span>
          ) : null}
        </span>
      </label>

      <div className="rounded-xl border border-slate-200">
        <button type="button" onClick={() => setProOpen((prev) => !prev)} aria-expanded={proOpen}
          className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-sm font-semibold text-slate-800">
          <span>Уточнить пропорции (Pro-режим)</span>
          <span className="text-slate-400">{proOpen ? '−' : '+'}</span>
        </button>

        {proOpen ? (
          <div className="space-y-4 border-t border-slate-100 px-3 py-3">
            {armSpanCm === undefined ? (
              <button type="button" onClick={() => patch({ armSpanCm: 170 })}
                className="w-full rounded-lg border border-dashed border-slate-300 px-3 py-2 text-sm text-slate-600 hover:border-blue-400 hover:text-blue-600">
                + Указать размах рук
              </button>
            ) : (
              <div className="space-y-1">
                <RangeField id="rider-armspan" label="Размах рук" min={140} max={220} step={1}
                  value={armSpanCm} badge={`${armSpanCm} см`}
                  hint="Между кончиками средних пальцев разведенных рук"
                  onChange={(next) => patch({ armSpanCm: next })} />
                <button type="button" onClick={() => patch({ armSpanCm: undefined })}
                  className="text-xs font-medium text-slate-500 underline hover:text-slate-700">
                  Сбросить
                </button>
              </div>
            )}

            <div className="space-y-1.5">
              <p className="text-sm font-medium text-slate-700">Гибкость спины</p>
              {FLEX_OPTIONS.map((option) => (
                <button key={option.id} type="button" aria-pressed={value.flexibility === option.id}
                  onClick={() => { hapticSelection(); patch({ flexibility: option.id }); }}
                  className={`block w-full rounded-lg px-3 py-2 text-left text-sm ${
                    value.flexibility === option.id
                      ? 'bg-blue-50 font-semibold text-blue-700 ring-1 ring-blue-200'
                      : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}>
                  {option.label}
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              <p className="text-sm font-medium text-slate-700">Размер стопы (EU)</p>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setShoe(shoeSizeEu - 1)}
                  aria-label="Уменьшить размер стопы"
                  className="h-9 w-9 rounded-lg bg-slate-100 text-lg font-semibold text-slate-700">
                  −
                </button>
                <input type="number" min={35} max={48} step={1} value={shoeSizeEu}
                  onChange={(event) => setShoe(Number(event.target.value))}
                  className="w-16 rounded-lg border border-slate-300 px-2 py-1.5 text-center text-sm tabular-nums" />
                <button type="button" onClick={() => setShoe(shoeSizeEu + 1)}
                  aria-label="Увеличить размер стопы"
                  className="h-9 w-9 rounded-lg bg-slate-100 text-lg font-semibold text-slate-700">
                  +
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}

export default RiderInputForm;
