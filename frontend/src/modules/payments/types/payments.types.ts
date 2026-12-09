/**
 * Types of the Telegram Stars donation flow.
 *
 * Pure module: no React, no DOM, no Telegram SDK — the service and the UI both
 * import from here, so the state machine of a donation lives in one place.
 */

/** Terminal status reported by `Telegram.WebApp.openInvoice`. */
export type StarsPaymentStatus = 'paid' | 'cancelled' | 'failed' | 'pending';

/**
 * Result of a single donation tap.
 *
 * Every branch maps onto one calm Russian line in the UI: `paid` is the only
 * success, `error` means "try later", the rest explain the environment.
 */
export type StarsDonationOutcome =
  | StarsPaymentStatus
  | 'error'
  | 'not_configured'
  | 'outside_telegram'
  | 'unsupported_client';

/** Preset tiers of the support block (Telegram Stars). */
export const PRESET_STAR_AMOUNTS: readonly number[] = [25, 50, 150];
