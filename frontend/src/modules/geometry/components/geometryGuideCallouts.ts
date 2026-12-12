/**
 * Projected callout geometry of the interactive reference diagram.
 *
 * Pure: takes the solved `FrameNodes` (real millimetres, BB at the origin) and
 * the viewport projection, then returns screen-space dimension lines / angle
 * arcs for all twelve measurements. The millimetre shapes live in
 * `geometryGuideShapes.ts`; this module only projects them and builds the SVG
 * arc path. Missing values stay `null` and render as an em dash.
 */
import type { CatalogFrame } from '../types/geometry.types';
import type { Vec } from '../services/bikeGeometry';
import type { FrameNodes } from '../svg/frameNodes';
import { GUIDE_KEYS, GUIDE_LABELS, type GuideKey } from './geometryGuideMarkers';
import { guideShape, guideShapeValue } from './geometryGuideShapes';

export interface GuideCallout {
  key: GuideKey;
  label: string;
  value: number | null;
  /** Projected line ends (an arc uses its two end points too). */
  a: Vec;
  b: Vec;
  /** Projected pill anchor. */
  at: Vec;
  /** SVG arc path of an angle callout, `null` for a plain dimension line. */
  arcPath: string | null;
}

const at = (x: number, y: number): Vec => ({ x, y });

const lift = (center: Vec, dir: Vec, radius: number): Vec =>
  at(center.x + dir.x * radius, center.y + dir.y * radius);

/** Builds all twelve callouts in the screen space of `project`. */
export function buildGuideCallouts(
  frame: CatalogFrame,
  nodes: FrameNodes,
  project: (point: Vec) => Vec,
): GuideCallout[] {
  const scale = Math.abs(project(at(1000, 0)).x - project(at(0, 0)).x) / 1000;
  return GUIDE_KEYS.map((key) => {
    const shape = guideShape(key, nodes);
    const value = guideShapeValue(frame, nodes, key);
    const label = GUIDE_LABELS[key];
    if (shape.kind === 'line') {
      return {
        key,
        label,
        value,
        a: project(shape.a),
        b: project(shape.b),
        at: project(shape.at),
        arcPath: null,
      };
    }
    const center = project(shape.center);
    const start = project(lift(shape.center, shape.dirA, shape.radiusMm));
    const end = project(lift(shape.center, shape.dirB, shape.radiusMm));
    const radius = shape.radiusMm * scale;
    const cross =
      (start.x - center.x) * (end.y - center.y) - (start.y - center.y) * (end.x - center.x);
    return {
      key,
      label,
      value,
      a: start,
      b: end,
      at: project(shape.at),
      arcPath: `M ${start.x} ${start.y} A ${radius} ${radius} 0 0 ${cross > 0 ? 1 : 0} ${end.x} ${end.y}`,
    };
  });
}
