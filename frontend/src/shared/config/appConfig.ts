/**
 * Build-time configuration of the mini app.
 *
 * Every value comes from Vite env (`frontend/.env`), with a safe default so a
 * fresh checkout and a plain desktop browser keep working without setup.
 */

/** Typed keys of the Vite environment this module reads. */
type EnvKey = 'VITE_API_URL' | 'VITE_BOT_USERNAME';

/** Reads a trimmed `import.meta.env` string; `''` when unset or not under Vite. */
function readEnv(key: EnvKey): string {
  try {
    const value: unknown = import.meta.env[key];
    return typeof value === 'string' ? value.trim() : '';
  } catch {
    return '';
  }
}

/** Base URL of the FastAPI backend (`VITE_API_URL`, local uvicorn by default). */
export const API_URL = readEnv('VITE_API_URL') || 'http://localhost:8000';

/** Stars invoice endpoint (`POST /api/v1/payments/create-invoice`). */
export const CREATE_INVOICE_URL = `${API_URL}/api/v1/payments/create-invoice`;

/**
 * Bot that hosts the mini app; it is also the frame-photo / feedback receiver.
 * Set `VITE_BOT_USERNAME` to your own `@BotFather` bot name without the `@`.
 */
export const BOT_USERNAME = readEnv('VITE_BOT_USERNAME') || 'BikeSizeBot';

/**
 * Deep link into the bot chat: the payload is the documented
 * `t.me/<bot>?start=<payload>` form, which the webhook turns into the
 * frame-photo / feedback prompt (see `backend/app/bot/feedback.py`).
 */
export const FRAME_FEEDBACK_BOT_URL = `https://t.me/${BOT_USERNAME}?start=frame`;
