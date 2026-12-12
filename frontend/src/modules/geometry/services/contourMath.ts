/**
 * Shared schema v2.0 contour math.
 *
 * `front_center_mm` is not published by every brand, so the comparison table and
 * the tubular solver derive it from the wheelbase, chainstay and BB drop with
 * the same formula: `FC = sqrt((WB − sqrt(CS² − BB_drop²))² + BB_drop²)`.
 */

const positive = (value?: number | null): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;

const nonNegative = (value?: number | null): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;

/**
 * Derives the front centre (mm) from the rear triangle.
 *
 * Returns `null` unless both the wheelbase and the chainstay are known; a
 * missing BB drop is treated as a zero drop (the axles share the BB line).
 */
export function deriveFrontCenterMm(
  wheelbaseMm?: number | null,
  chainstayMm?: number | null,
  bbDropMm?: number | null,
): number | null {
  const wheelbase = positive(wheelbaseMm);
  const chainstay = positive(chainstayMm);
  if (wheelbase === null || chainstay === null) return null;
  const bbDrop = nonNegative(bbDropMm) ?? 0;
  const rearHorizontal = Math.sqrt(Math.max(chainstay ** 2 - bbDrop ** 2, 0));
  const frontHorizontal = wheelbase - rearHorizontal;
  return Math.sqrt(frontHorizontal ** 2 + bbDrop ** 2);
}

/** Horizontal BB → front-axle distance implied by a true front centre. */
export function frontCenterHorizontalMm(
  frontCenterMm: number,
  bbDropMm?: number | null,
): number {
  const bbDrop = nonNegative(bbDropMm) ?? 0;
  return Math.sqrt(Math.max(frontCenterMm ** 2 - bbDrop ** 2, 1));
}
