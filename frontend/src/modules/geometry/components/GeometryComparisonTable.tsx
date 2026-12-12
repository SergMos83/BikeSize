import type { CatalogFrame } from '../types/geometry.types';
import {
  buildGeometryRows,
  formatGeometryDelta,
  formatGeometryValue,
  type GeometryFieldKey,
} from '../services/geometryFields';

export interface GeometryComparisonFrame {
  frame: CatalogFrame;
  accent: 'blue' | 'orange';
}

export interface GeometryComparisonTableProps {
  /** One frame (geometry sheet) or two frames (side-by-side comparison). */
  frames: GeometryComparisonFrame[];
  /** Field key of the row highlighted in the geometry reference diagram. */
  selectedKey?: string | null;
  /** Fires on a row tap (table ↔ diagram highlight). */
  onSelectRow?: (fieldKey: GeometryFieldKey) => void;
}

const ACCENT_COLOR: Record<GeometryComparisonFrame['accent'], string> = {
  blue: '#2E8BE6',
  orange: '#F97316',
};

const SLOT_LABEL: Record<GeometryComparisonFrame['accent'], string> = {
  blue: 'Синий',
  orange: 'Оранжевый',
};

/**
 * Complete non-null geometry table.
 *
 * Rows where every visible frame has `null` are dropped. With two frames the
 * table adds a `Δ` column (second minus first); with one frame only the value
 * column is rendered, so the same component serves the compare tab and the
 * geometry sheet.
 */
export function GeometryComparisonTable({
  frames,
  selectedKey = null,
  onSelectRow,
}: GeometryComparisonTableProps) {
  if (frames.length === 0) return null;

  const rows = buildGeometryRows(frames.map((item) => item.frame));
  if (rows.length === 0) return null;

  const compare = frames.length === 2;
  const deltaOf = (values: (number | null)[]): number | null =>
    compare && values[0] !== null && values[1] !== null ? values[1] - values[0] : null;

  return (
    <div className="overflow-hidden rounded-xl ring-1 ring-line" data-geometry-table>
      <table className="w-full border-collapse text-[10px]">
        <thead>
          <tr className="bg-soft text-[9px] uppercase tracking-wide text-muted">
            <th className="px-2 py-1.5 text-left font-semibold">Параметр</th>
            {frames.map((item) => (
              <th key={item.accent} className="px-1.5 py-1.5 text-right font-semibold">
                <span className="inline-flex items-center justify-end gap-1">
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: ACCENT_COLOR[item.accent] }}
                  />
                  {compare ? SLOT_LABEL[item.accent] : 'Значение'}
                </span>
              </th>
            ))}
            {compare ? <th className="px-2 py-1.5 text-right font-semibold">Δ</th> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ field, values }, index) => (
            <tr
              key={field.key}
              data-geometry-row={field.key}
              data-geometry-active={selectedKey === field.key ? 'true' : 'false'}
              onClick={onSelectRow ? () => onSelectRow(field.key) : undefined}
              className={`${
                selectedKey === field.key
                  ? 'bg-accent/10'
                  : index % 2 === 0
                    ? 'bg-card'
                    : 'bg-soft'
              } ${onSelectRow ? 'cursor-pointer active:bg-accent/15' : ''}`}
            >
              <td
                className={`px-2 py-1 font-medium ${
                  selectedKey === field.key ? 'text-accent' : 'text-ink'
                }`}
              >
                {field.label}
              </td>
              {values.map((value, slot) => (
                <td
                  key={frames[slot]?.accent ?? slot}
                  className="px-1.5 py-1 text-right tabular-nums text-ink"
                >
                  {formatGeometryValue(value, field)}
                </td>
              ))}
              {compare ? (
                <td className="px-2 py-1 text-right font-semibold tabular-nums text-muted">
                  {formatGeometryDelta(deltaOf(values), field)}
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default GeometryComparisonTable;
