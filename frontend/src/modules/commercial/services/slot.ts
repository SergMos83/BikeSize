/**
 * Client for the backend commercial slot (`GET /api/v1/config/commercial-slot`
 * + `GET /api/v1/go`). The stored template owns the destination URL, so the
 * frontend never builds an advertiser link itself — it only forwards the bike
 * context (`brand` / `model` / `size` / `discipline`) for click logging.
 */
import { API_URL } from '../../../shared/config/appConfig';

/** Active slot configuration as consumed by the mini app. */
export interface CommercialSlot {
  isActive: boolean;
  mode: string;
  buttonTextTemplate: string;
  urlTemplate: string;
  eridLabel: string | null;
}

/** Bike context forwarded to the redirect endpoint and the analytics goal. */
export interface SlotContext {
  brand: string;
  model: string;
  size: string;
  discipline: string;
}

/** Raw snake_case row from `GET /api/v1/config/commercial-slot`. */
interface RawCommercialSlot {
  is_active?: boolean;
  mode?: string;
  button_text_template?: string;
  url_template?: string;
  erid_label?: string | null;
}

export const SLOT_CONFIG_URL = `${API_URL}/api/v1/config/commercial-slot`;
export const SLOT_GO_URL = `${API_URL}/api/v1/go`;
export const SLOT_CLICK_URL = `${API_URL}/api/v1/analytics/slot-click`;

/** Maps the API row; returns `null` when the slot is switched off. */
function toSlot(raw: RawCommercialSlot): CommercialSlot | null {
  if (raw.is_active === false) return null;
  const text = (raw.button_text_template ?? '').trim();
  if (!text) return null;
  return {
    isActive: true,
    mode: raw.mode ?? 'cpa',
    buttonTextTemplate: text,
    urlTemplate: raw.url_template ?? '',
    eridLabel: (raw.erid_label ?? '').trim() || null,
  };
}

/** Reads the slot config; `null` on any failure (offline backend, old build). */
export async function fetchCommercialSlot(signal?: AbortSignal): Promise<CommercialSlot | null> {
  try {
    const res = await fetch(SLOT_CONFIG_URL, { signal });
    if (!res.ok) return null;
    return toSlot((await res.json()) as RawCommercialSlot);
  } catch {
    return null;
  }
}

/** Fills `{brand} {model} {size} {discipline}` placeholders; unknown ones stay. */
export function renderSlotText(template: string, ctx: SlotContext): string {
  return template
    .replace(/\{brand\}/g, ctx.brand)
    .replace(/\{model\}/g, ctx.model)
    .replace(/\{size\}/g, ctx.size)
    .replace(/\{discipline\}/g, ctx.discipline)
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** Sanitized `/go` URL: only bike context travels, never a destination URL. */
export function buildSlotGoUrl(ctx: SlotContext): string {
  const params = new URLSearchParams();
  if (ctx.brand) params.set('brand', ctx.brand);
  if (ctx.model) params.set('model', ctx.model);
  if (ctx.size) params.set('size', ctx.size);
  if (ctx.discipline) params.set('discipline', ctx.discipline);
  const query = params.toString();
  return query ? `${SLOT_GO_URL}?${query}` : SLOT_GO_URL;
}

/** Bare erid token from «Реклама. ООО ..., erid: 2Vfn». */
export function extractErid(eridLabel: string | null | undefined): string {
  const label = (eridLabel ?? '').trim();
  if (!label) return '';
  const token = label.toLowerCase().includes('erid:') ? label.split(/erid:/i)[1] : label;
  return (token ?? '').trim().replace(/^[.,;\s]+|[.,;\s]+$/g, '');
}

/**
 * Renders the server-stored `url_template` for the in-app browser.
 *
 * Supported placeholders: `{brand}`, `{model}`, `{size}`, `{query}` (brand +
 * model + size) and `{erid}`. Values are URI-encoded; anything that does not
 * resolve to an http(s) URL returns `''` so the caller can fall back to `/go`.
 */
export function buildSlotUrl(
  template: string,
  ctx: SlotContext,
  eridLabel?: string | null,
): string {
  if (!template.trim()) return '';
  const query = [ctx.brand, ctx.model, ctx.size].filter((part) => part.trim()).join(' ');
  const values: Record<string, string> = {
    brand: ctx.brand,
    model: ctx.model,
    size: ctx.size,
    query,
    erid: extractErid(eridLabel),
  };
  const url = template
    .replace(/\{(\w+)\}/g, (match, key: string) =>
      key in values ? encodeURIComponent(values[key]) : match,
    )
    .trim();
  return /^https?:\/\//i.test(url) ? url : '';
}

/**
 * Logs one anonymized click (`POST /api/v1/analytics/slot-click`).
 * Fire-and-forget: a failed log never blocks opening the advertiser link.
 */
export async function postSlotClick(mode: string, ctx: SlotContext): Promise<boolean> {
  try {
    const res = await fetch(SLOT_CLICK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        mode,
        brand: ctx.brand,
        model: ctx.model,
        size: ctx.size,
        discipline: ctx.discipline,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

