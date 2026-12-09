# Codebase Map — Велогараж (Модуль «Геометрия и Ростовка»)

## Infrastructure
* `docker-compose.yml` — Main orchestration (FastAPI + Aiogram worker, PostgreSQL 16, Frontend).
* `backend/.env.example` — Environment variables template (`BOT_TOKEN`, `ADMIN_CHAT_ID`, `DATABASE_URL`, `LLM_API_KEY`), read from the `backend/` working directory.
* `frontend/.env.example` — Build-time frontend variables (`VITE_API_URL`, `VITE_BOT_USERNAME`) consumed by `frontend/src/shared/config/appConfig.ts`.

## Backend (`backend/app/`)
* `main.py` — FastAPI application entry point, lifespan (starts Aiogram polling/webhook), CORS, router registration (`geometry`, `payments`, `telegram`).
* `core/config.py` — App settings via `pydantic-settings`.
* `core/security.py` — Telegram WebApp `initData` HMAC-SHA256 verification.
* `db/session.py` — Async SQLAlchemy engine & `get_db` dependency.
* `bot/telegram_api.py` — Minimal Bot API transport over `httpx` (`call_telegram_api`, `safe_telegram_call`, `TelegramApiError`).
* `bot/parsing.py` — Defensive readers for `Update` / `message` fields (sender, caption, image document, `/cmd` parsing).
* `bot/texts.py` — User-facing bot texts (start instructions, frame-received confirmation, donation thank-you, admin headers).
* `bot/feedback.py` — `/start`, `/start frame|feedback`, photo / image-document / text forwarding to `ADMIN_CHAT_ID`.
* `bot/payments.py` — `successful_payment` thank-you message plus Stars receipt to the author.
* `bot/webhook.py` — `POST /api/v1/telegram/webhook`: answers `pre_checkout_query`, dispatches payments and feedback.
* `bot/handlers/moderation.py` — Aiogram 3 callback handlers (`approve`, `reject`, `ban`) for admin chat (planned).
* `modules/payments/services/stars.py` — Telegram Stars (`XTR`) `createInvoiceLink` call (1–2500 ⭐, default 50).
* `modules/payments/schemas.py` — `CreateInvoiceRequest` / `CreateInvoiceResponse` (`{"invoiceLink": ...}`).
* `modules/payments/router.py` — `POST /api/v1/payments/create-invoice`.
* `modules/geometry/models.py` — SQLAlchemy models: `FrameGeometry`, `UserReputation`, `FitAnalyticsLog`.
* `modules/geometry/schemas.py` — Pydantic v2 DTOs for API & LLM structured outputs.
* `modules/geometry/router.py` — REST API endpoints (`/api/v1/geometry/...`).
* `modules/geometry/services/sanity_check.py` — Geometric validation rules (angles, bounds, size monotonicity).
* `modules/geometry/services/matching.py` — Stack/Reach tolerance search (±10–15 mm) & Dream Bike pairing.
* `modules/geometry/services/crowdsourcing.py` — Multimodal LLM parser & quarantine pipeline.
* `modules/geometry/services/card_generator.py` — Pillow PNG renderer for shareable Dream Bike cards.
* `modules/geometry/services/calibration.py` — Periodic brand sizing offset recalculation.

## Frontend (`frontend/src/`)
* `shared/telegram/useTelegram.ts` — Telegram WebApp SDK wrapper (`initData`, haptics, `openTelegramUrl` deep links, Stars `openInvoice` typing).
* `modules/geometry/types/geometry.types.ts` — Core TypeScript interfaces and enums.
* `modules/geometry/math/constants.ts` — Discipline coefficients (Road, Gravel, MTB) and thresholds.
* `modules/geometry/math/calculator.ts` — Core anthropometric fit engine (Stack, Reach, saddle, cranks, stem, toe overlap).
* `modules/geometry/math/comparator.ts` — Frame delta calculator and "Try on me" scoring.
* `modules/geometry/math/__tests__/calculator.test.ts` — Vitest unit tests with 15 reference profiles.
* `modules/geometry/components/BikeSvgVisualizer.tsx` — SVG frame renderer (single callouts + dual BB-aligned overlay).
* `frontend/src/modules/geometry/components/RiderInputForm.tsx` — Basic & Pro-mode anthropometric inputs.
* `frontend/src/modules/geometry/components/FitResultView.tsx` — Results screen, matched bikes, badges, share & tire pressure buttons.
* `frontend/src/modules/geometry/components/CompareBikesView.tsx` — "Explain the frame" and "Compare two bikes" tabs.
* `shared/config/appConfig.ts` — Build-time config (`VITE_API_URL`, `CREATE_INVOICE_URL`, `VITE_BOT_USERNAME`, `FRAME_FEEDBACK_BOT_URL`); `frontend/.env.example` lists the variables.
* `modules/payments/types/payments.types.ts` — `StarsDonationOutcome`, `StarsPaymentStatus` and the `PRESET_STAR_AMOUNTS` tiers (25 / 50 / 150 ⭐).
* `modules/payments/services/invoice.ts` — Stars invoice HTTP client (`POST /api/v1/payments/create-invoice`), amount bounds 1–2500, timeout, typed `StarsError`.
* `modules/payments/services/webAppBridge.ts` — Structural `window.Telegram.WebApp` bridge: `openInvoice` sheet (+ promise/callback), `openTelegramLink` fallback.
* `modules/payments/services/stars.ts` — `openStarsDonation(amount)` orchestration, environment guards, re-export of the public invoice API.
* `modules/payments/services/__tests__/stars.test.ts` — Vitest suite for invoice request, outside-Telegram, unsupported client, paid/cancelled/pending and failure paths.
* `modules/payments/components/StarsDonationCard.tsx` — Stars support block with preset buttons and one inline outcome banner ("Спасибо за поддержку проекта! ⭐️" on `paid`).
* `modules/payments/components/FrameFeedbackButton.tsx` — "📸 Прислать фото рамы / Написать автору" deep link into the bot (`?start=frame`).
* `modules/payments/components/SupportFooter.tsx` — Footer wrapper rendering the donation block plus the feedback action on both tabs.
