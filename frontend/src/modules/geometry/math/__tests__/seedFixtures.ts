/**
 * Shared seed-catalog fixtures for the fit calibration tests.
 *
 * All 22 `backend/seeds/*.json` dumps are flattened into one typed list. Rows
 * without a published Reach (the 2026 Demo 11 downhill frames) cannot be
 * scored, so they are dropped. The `heightCohort()` helper keeps only
 * current-market frames (`is_current_market !== false`), so pre-2020 archive
 * rows with legacy short Reach cannot skew a 2025–2026 catalog comparison.
 */
import aspect from '../../../../../../backend/seeds/aspect.json';
import bianchi from '../../../../../../backend/seeds/bianchi.json';
import cannondale from '../../../../../../backend/seeds/cannondale.json';
import cannondaleLegacy from '../../../../../../backend/seeds/cannondale_legacy.json';
import canyon from '../../../../../../backend/seeds/canyon.json';
import corratec from '../../../../../../backend/seeds/corratec.json';
import format from '../../../../../../backend/seeds/format.json';
import giant from '../../../../../../backend/seeds/giant.json';
import gt from '../../../../../../backend/seeds/gt.json';
import hagen from '../../../../../../backend/seeds/hagen.json';
import intense from '../../../../../../backend/seeds/intense.json';
import jamis from '../../../../../../backend/seeds/jamis.json';
import merida from '../../../../../../backend/seeds/merida.json';
import norco from '../../../../../../backend/seeds/norco.json';
import outleap from '../../../../../../backend/seeds/outleap.json';
import shulz from '../../../../../../backend/seeds/shulz.json';
import specialized from '../../../../../../backend/seeds/specialized.json';
import stinger from '../../../../../../backend/seeds/stinger.json';
import tru from '../../../../../../backend/seeds/tru.json';
import tsunami from '../../../../../../backend/seeds/tsunami.json';
import twitter from '../../../../../../backend/seeds/twitter.json';
import welt from '../../../../../../backend/seeds/welt.json';

/** The subset of a seed row the calibration tests rely on. */
export interface SeedRow {
  discipline: string;
  stack_mm: number;
  reach_mm: number;
  sta_deg?: number | null;
  claimed_min_height_cm: number | null;
  claimed_max_height_cm: number | null;
  is_current_market?: boolean;
}

/** Raw JSON row: the dump may publish `null` where the model has no value. */
type SeedJsonRow = Omit<SeedRow, 'reach_mm'> & { reach_mm: number | null };

const RAW = [
  aspect, bianchi, cannondale, cannondaleLegacy, canyon, corratec, format, giant,
  gt, hagen, intense, jamis, merida, norco, outleap, shulz, specialized, stinger,
  tru, tsunami, twitter, welt,
];

/** Every measurable seed row (current market plus archive). */
export const SEED_ROWS: SeedRow[] = (RAW as unknown as SeedJsonRow[][])
  .flat()
  .filter((row): row is SeedJsonRow & { reach_mm: number } => row.reach_mm !== null);

/** Current-market frames only — archive / secondary-market rows are excluded. */
export const CURRENT_MARKET_ROWS = SEED_ROWS.filter((row) => row.is_current_market !== false);

/** Current-market frames whose claimed height window is centred on the rider. */
export function heightCohort(discipline: string, heightCm: number): SeedRow[] {
  return CURRENT_MARKET_ROWS.filter((row) => {
    if (row.discipline !== discipline) return false;
    if (row.claimed_min_height_cm === null || row.claimed_max_height_cm === null) return false;
    const centre = (row.claimed_min_height_cm + row.claimed_max_height_cm) / 2;
    return Math.abs(centre - heightCm) <= 4;
  });
}
