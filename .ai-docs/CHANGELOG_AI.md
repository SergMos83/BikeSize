# AI Episodic Changelog
Compressed history of completed features. Read this to understand past architectural decisions.

## T16 — Frontend Stars donations & frame-photo feedback action
* `shared/config/appConfig.ts` — `API_URL`, `CREATE_INVOICE_URL`, `BOT_USERNAME` (`VITE_BOT_USERNAME`, default `BikeSizeBot`) and `FRAME_FEEDBACK_BOT_URL` (`https://t.me/<bot>?start=frame`); `frontend/.env.example` + typed `vite-env.d.ts`.
* `modules/payments/services/` split into `invoice.ts` (HTTP `POST /api/v1/payments/create-invoice`, 1–2500 bounds, 8 s timeout, typed `StarsError`), `webAppBridge.ts` (structural `window.Telegram.WebApp` reads, `openInvoice` with promise *and* callback, `openTelegramLink` fallback) and `stars.ts` (`openStarsDonation` orchestration, re-exports). Kept every file < 250 LOC.
* `modules/payments/components/` — `StarsDonationCard` (25 / 50 / 150 ⭐ preset buttons, one inline banner per outcome, «Спасибо за поддержку проекта! ⭐️» on `paid`, calm text outside Telegram), `FrameFeedbackButton` («📸 Прислать фото рамы / Написать автору»), `SupportFooter` mounted in `App.tsx` so both tabs carry the support block.
* `shared/telegram/useTelegram.ts` — added `openInvoice` typing, `hapticNotification` and the generic `openTelegramUrl` (Telegram link → `openLink` → new tab + `bikesize:open-link` event); `openTirePressureCalculator` now reuses it.
* Verified: `tsc --noEmit`, `npm run build`, `vitest run` (25 tests, 10 new for the Stars flow), all source files ≤ 250 LOC.

## T15 — Telegram Stars donations + bot update sink
* `app/modules/payments/` — `POST /api/v1/payments/create-invoice` (`amount` 1–2500, default 50) calls Bot API `createInvoiceLink` with `currency="XTR"`, empty `provider_token`, `payload = custom_payload || "donate_stars"` and returns `{"invoiceLink": ...}`; 503 without `BOT_TOKEN`, 502 on Bot API failure.
* `app/bot/` — lightweight `httpx` Bot API transport (`telegram_api.py`), defensive update readers (`parsing.py`), texts (`texts.py`), feedback and payment handlers, and `POST /api/v1/telegram/webhook`.
* Webhook order: `pre_checkout_query` → `answerPreCheckoutQuery(ok=True)`; `successful_payment` → thank-you to the donor + Stars receipt to `ADMIN_CHAT_ID`; `/start`, `/start frame|feedback`, photos, image documents and text → header + `copyMessage` to `ADMIN_CHAT_ID`, user gets «✅ Получено!».
* Chosen transport over `aiogram` (declared in `requirements.txt` but not installed) so the webhook works in the same process as FastAPI without polling; matches BZCalc's `_telegram_api_call` conventions.
* `backend/.env.example` added (`BOT_TOKEN`, `ADMIN_CHAT_ID`, `DATABASE_URL`, `LLM_API_KEY`); `.ai-docs/CODEBASE_MAP.md` updated.
