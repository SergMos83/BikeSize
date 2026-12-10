/// <reference types="vite/client" />

/**
 * Typed Vite environment variables of the app.
 *
 * The variables are supplied at build time (`frontend/.env`, see `.env.example`).
 * Every one of them is optional: without it the app falls back to the local
 * backend and the default bot name in `shared/config/appConfig.ts`.
 */
interface ImportMetaEnv {
  /** Base URL of the FastAPI backend, e.g. `https://api.velogarage.dev`. */
  readonly VITE_API_URL?: string;
  /** `@BotFather` bot name without `@` — host of the mini app and feedback sink. */
  readonly VITE_BOT_USERNAME?: string;
  /**
   * Yandex Metrika counter id (digits only). Unset = analytics disabled.
   * Never put a Telegram user id or `initData` here.
   */
  readonly VITE_YM_COUNTER_ID?: string;
  /**
   * Base link of the tire-pressure mini app, e.g. `https://t.me/tire_bot`.
   * The button appends `?startapp=discipline_<discipline>`.
   */
  readonly VITE_TIRE_BOT_URL?: string;
}
