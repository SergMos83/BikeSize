/**
 * Legacy Metrika goal helper (T23).
 *
 * The implementation now lives in `telemetry.ts` / `telemetryPayload.ts`:
 * every goal still goes to Metrika `reachGoal`, and it is additionally stored
 * server-side as the mapped funnel event (`EVENT_TO_FUNNEL`). Importing from
 * either module is fine — all existing call sites keep working unchanged.
 */
export {
  ALLOWED_PARAM_KEYS,
  EVENT_TO_FUNNEL,
  EVENTS_URL,
  FUNNEL_EVENTS,
  buildEventBody,
  buildMeta,
  initYandexMetrika,
  postFunnelEvent,
  sanitizeParams,
  trackEvent,
  type FunnelEventName,
  type RawGoalParams,
  type TelemetryEventBody,
} from './telemetry';
export { trackEvent as default } from './telemetry';

