# Codebase Map — Велогараж (Модуль «Геометрия и Ростовка»)

## Infrastructure
* `docker-compose.yml` — Main orchestration (FastAPI + Aiogram worker, PostgreSQL 16, Frontend).
* `backend/.env.example` — Environment variables template (`BOT_TOKEN`, `ADMIN_CHAT_ID`, `DATABASE_URL`, `LLM_API_KEY`, `BOT_USERNAME`, `COMMERCIAL_SLOT_*`), read from the `backend/` working directory.
* `frontend/.env.example` — Build-time frontend variables (`VITE_API_URL`, `VITE_BOT_USERNAME`, `VITE_YM_COUNTER_ID`) consumed by `frontend/src/shared/config/appConfig.ts`.

## Backend (`backend/app/`)
* `main.py` — FastAPI application entry point, lifespan (starts Aiogram polling/webhook, seeds frames + the commercial slot config), CORS, router registration (`geometry`, `payments`, `commercial`, `telegram`).
* `core/config.py` — App settings via `pydantic-settings` (Telegram, DB, LLM, `BOT_USERNAME`, `COMMERCIAL_SLOT_*` seed defaults).
* `core/security.py` — Telegram WebApp `initData` HMAC-SHA256 verification.
* `db/session.py` — Async SQLAlchemy engine & `get_db` dependency; attaches the SQLite pragma listener on startup.
* `db/sqlite_pragmas.py` — Connection listener running `PRAGMA journal_mode=WAL`, `synchronous=NORMAL`, `busy_timeout=5000` on every SQLite connection (concurrent analytics writes / webhooks never hit `database is locked`).
* `bot/telegram_api.py` — Minimal Bot API transport over `httpx` (`call_telegram_api`, `safe_telegram_call`, `TelegramApiError`).
* `bot/parsing.py` — Defensive readers for `Update` / `message` fields (sender, caption, image document, `/cmd` parsing).
* `bot/texts.py` — User-facing bot texts (start instructions, frame-received confirmation, donation thank-you, admin headers).
* `bot/feedback.py` — `/start`, `/start frame|feedback`, photo / image-document / text forwarding to `ADMIN_CHAT_ID`.
* `bot/payments.py` — `successful_payment` thank-you message plus Stars receipt to the author.
* `bot/webhook.py` — `POST /api/v1/telegram/webhook`: answers `pre_checkout_query`, routes moderation callbacks and the admin `/pending` digest, then dispatches payments and feedback.
* `bot/moderation.py` — Admin pre-moderation over inline buttons: `mod:current:<id>` / `mod:archive:<id>` callback data, `apply_decision` (`approved` + market flag), `/pending` digest and the two-button keyboard («Одобрить в актуальные» / «Одобрить в архив»).
* `modules/payments/services/stars.py` — Telegram Stars (`XTR`) `createInvoiceLink` call (1–2500 ⭐, default 50).
* `modules/payments/schemas.py` — `CreateInvoiceRequest` / `CreateInvoiceResponse` (`{"invoiceLink": ...}`).
* `modules/payments/router.py` — `POST /api/v1/payments/create-invoice`.
* `modules/geometry/models.py` — SQLAlchemy models: `FrameGeometry` (incl. market split `is_current_market` / `model_year`), `UserReputation`, `FitAnalyticsLog`.
* `modules/geometry/schemas.py` — Pydantic v2 DTOs for API & LLM structured outputs (`FrameCatalogItemDTO` / `FrameImportItem` expose `is_current_market`, `model_year` 1990–2030).
* `modules/geometry/router.py` — REST API endpoints (`/api/v1/geometry/...`); `/frames` returns every approved frame regardless of market, `/match` filters by market.
* `modules/geometry/services/sanity_check.py` — Geometric validation rules (angles, bounds, size monotonicity inside a wheel ladder `26/27.5/29`); `SIZE_ALIASES` + `SIZE_TOKEN_RE` normalise `SM/MD/LG` and composite labels, `WHEEL_SUFFIX_RE` splits bracketed wheels (`MD (27.5")`), `MONOTONIC_TOLERANCE_MM = 5`.
* `modules/geometry/services/matching.py` — Stack/Reach tolerance search (±18 mm) & Dream Bike pairing; Body Fit is limited to `is_current_market=True` except archived benchmarks.
* `modules/geometry/services/crowdsourcing.py` — Multimodal LLM parser & quarantine pipeline.
* `modules/geometry/services/card_generator.py` — Pillow PNG renderer for shareable Dream Bike cards.
* `modules/geometry/services/calibration.py` — Periodic brand sizing offset recalculation.
* `modules/commercial/models.py` — `CommercialSlotConfig` (single row, id=1: `is_active`, `mode`, `button_text_template`, `url_template`, `erid_label`) and `CommercialClickLog` (`timestamp`, `mode`, `brand`, `model`, `size`, `discipline`).
* `modules/commercial/schemas.py` — `CommercialMode` (`cpa` / `b2b_pitch` / `sponsor`), `CommercialSlotDTO`, `CommercialSlotUpdate`, `SlotClickRequest` / `SlotClickResponse`.
* `modules/commercial/router.py` — `GET|PUT /api/v1/config/commercial-slot` (PUT is Telegram-auth admin only, 422 on unsafe templates), `POST /api/v1/analytics/slot-click`, `GET /api/v1/go` (302 built only from the stored template — no open redirect).
* `modules/commercial/services/slot_templates.py` — Per-mode default copy/URLs, `{brand} {model} {size} {query} {erid}` placeholders, `quote_plus` URL rendering (Cyrillic-safe, encoded once) and `http(s)`-only template validation.
* `modules/commercial/services/slot_store.py` — Seed/heal the config row from `.env`, apply admin updates (mode switch resets defaults), `record_click` and `track_slot_click` (resolve → log → redirect, disabled slot returns `None`).

## Backend tooling (`backend/`)
* `backend/scripts/recreate_db.py` — Drops/recreates the local SQLite schema (`drop_all` + `create_all`), reseeds 18 frames and asserts the T19 market columns exist.
* `backend/scripts/load_seeds.py` — Generic seed loader: imports any `backend/seeds/*.json` (no args = every file) through the standard import pipeline (geometric sanity gate + `(brand, model, size_label, model_year)` dedupe), storing rows `moderation_status='approved'`; the file is validated one `(brand, model, model_year)` family at a time (`group_by_family()`), `is_current_market=False` is forced for `One Size` rows, otherwise the JSON value is kept. Prints per-file frames/families/imported/skipped counters.
* `backend/seeds/outleap_2026.json` — Outleap 2026 catalog dump (74 frame sizes, road/gravel/mtb, `model_year: 2026`), cleaned into valid JSON (leading `son` artifact removed).
* `backend/seeds/shulz_2026.json` — SHULZ 2026 catalog dump (61 frame sizes, `model_year: 2026`), consumed by `scripts/load_seeds.py`.
* `backend/seeds/welt_2026.json` — Welt catalog dump (123 frame sizes, `model_year: 2026` current-market + `2025` archive siblings, renamed from `welt_geometry.json`).
* `backend/seeds/ts_geo.json` — six-brand budget/mid catalog dump (252 frame sizes: Cannondale 51, Corratec 50, GT 36, Intense 45, Jamis 58, Norco 12; `model_year` 2021–2026), repaired from an LLM export (`Use code with caution.` artifacts and unescaped inch marks) and stored as canonical JSON.
* `backend/tests/smoke_multiyear_dedupe.py` — Dependency-free async smoke test for the year-aware dedupe: 2026 + 2025 rows coexist, re-import is idempotent, `NULL` model years stay their own entry.
* `backend/tests/smoke_market_split.py` — Dependency-free async smoke test (run directly with the venv Python): server default `is_current_market=True`, import default, Body Fit exclusion, catalog inclusion.
* `backend/tests/smoke_moderation_actions.py` — Dependency-free async smoke test for the T20 approval actions: both inline destinations, admin-only guard, `/pending` digest keyboard.
* `backend/tests/moderation_helpers.py` — Shared fixtures for the moderation smoke run (throwaway SQLite DB, fake Bot API caller, pending-frame / callback builders).
* `backend/tests/smoke_commercial_slot.py` — Dependency-free async smoke test for the T22 commercial slot: WAL/`busy_timeout` pragmas, `.env` seeding, Cyrillic `{query}` encoding, `mode`/`erid_label` updates through `GET /api/v1/config/commercial-slot`, click logging via `/analytics/slot-click` and the `/api/v1/go` 302 (open-redirect guard, disabled slot → 503).
* `backend/tests/commercial_helpers.py` — Shared T22 fixtures: throwaway SQLite DSN, deterministic `COMMERCIAL_SLOT_*` env, ASGI `httpx` client, click-log queries.

## Frontend (`frontend/src/`)
* `shared/telegram/useTelegram.ts` — Telegram WebApp SDK wrapper (`initData`, `colorScheme` + `themeChanged`, `selectionChanged` / `impactOccurred` haptics, `openTelegramUrl` deep links, `openExternalUrl` via `openLink`, tire-pressure deep link, Stars `openInvoice` typing).
* `App.tsx` — UI v2 shell: theme + safe-area container, Windows 11 folder tabs `Подбор размера` / `База и сравнение` (`FolderTabs`), `useBikeMatches` + `calculateRiderFit` wiring, sticky results pill, `calc_used` / `compare_tab_opened` goals, sanitized SPA hits and the `ComparePreset` (frame id / filter chip) handed to the catalog tab.
* `shared/theme/useTheme.ts` — `ThemeMode` (`light` / `dark`): stored choice → `Telegram.WebApp.colorScheme` → `prefers-color-scheme`, writes `<html class="theme-light">` and follows the live `themeChanged` event.
* `shared/ui/SegmentedControl.tsx` / `ThemeToggle.tsx` / `VerticalSlider.tsx` / `Stepper.tsx` / `SearchableSelect.tsx` — UI v2 atoms: merged full-width pill switcher (`tones` for the traffic-light posture control), ☀️ / 🌙 button, 4px-track rotated vertical slider with `+` / `−` (`impactOccurred('light')`), foot / size stepper (`haptic: 'impact' | 'selection'`) and the searchable dropdown shared by the cascading brand → model picker.
* `modules/geometry/components/AppHeader.tsx` — title plus the theme toggle.
* `modules/geometry/components/FolderTabs.tsx` — Windows 11 folder-style tab bar: raised `rounded-t-xl` active tab, top / side border, `-mb-px` seamless merge with the screen below, no blue accent bar.
* `modules/geometry/components/BodyFitTab.tsx` — «Подбор размера»: discipline pills (`Шоссе / Грэвел / МТБ`), `Базовый / Pro` toggle, garage bar, measurement card, controls and results.
* `modules/geometry/components/GarageProfileBar.tsx` + `modules/geometry/services/garageProfiles.ts` — one compact garage bar: 3 body profiles in `localStorage` (`bikesize.garage.v1`), static `Мой профиль` label + `+ Сохранить` while one profile exists, a `<select>` switch plus `×` for extra profiles from two on, `window.prompt` naming (`Профиль 2` / `Профиль 3`), defensive parsing, oldest slot replaced when full.
* `modules/geometry/components/MeasurementsCard.tsx` — symmetric 3-column card: inseam slider · silhouette · height slider, then a single row with the «Не знаю длину ног (инсим)» checkbox and the compact `? Как измерить` trigger.
* `modules/geometry/components/RiderSilhouette.tsx` — SVG silhouette with dynamic height / inseam level lines and the horizontal T-pose arm animation (Pro arm span).
* `modules/geometry/components/HowToMeasureModal.tsx` — «? Как измерить с книгой» instruction sheet with the SVG book guide.
* `modules/geometry/components/FitControls.tsx` — posture segmented control (`Спорт / Баланс / Комфорт`), Pro arm span + «Индекс рук», 3-card spine flexibility selector with mini SVG icons, foot stepper.
* `modules/geometry/components/FitResultsCard.tsx` — blue-border (`#2E8BE6`) results card: highlights, top-3 matches, `erid` caption, «Посмотреть все подходящие модели →», the 50 / 50 `Давление в шинах` · `Поделиться` row (the old «Байк мечты» box is gone).
* `modules/geometry/components/FitHighlights.tsx` / `FitWarnings.tsx` — large `СТЭК` / `РИЧ` numbers, size badge, blueprint callouts, `Седло / Шатуны / Вынос` grid, «Нога цепляет колесо (оверлап)» status and advisory chips.
* `modules/geometry/components/MatchList.tsx` — top-3 matching bikes: row tap jumps to the catalog with the bike in the blue slot, a dedicated `💸` button opens `/api/v1/go`, fit score, `СТЭК` / `РИЧ` deltas, expert badges and the 10px `erid` caption.
* `modules/geometry/components/StickySummaryBar.tsx` — fixed `Ростовка • Стэк • Рич ↑` pill that smooth-scrolls to `#fit-results`.
* `modules/geometry/components/CompareTab.tsx` — «База и сравнение»: cascading search card, filter chips, two bike slot cards, BB-aligned overlay, diagnostics and the geometry bottom sheet.
* `modules/geometry/components/CascadingFramePicker.tsx` — `Бренд` → `Модель (год)` linked searchable selectors; the card border mirrors the active slot (blue `#2E8BE6` / orange) and archive families are marked `Архив`.
* `modules/geometry/components/FilterChips.tsx` — scrollable `Под мой рост / Все / Шоссе / Грэвел / МТБ` chips with `pr-3` + a trailing `w-3` spacer (no clipped «МТБ»).
* `modules/geometry/components/BikeSlotCard.tsx` / `FrameSizeStepper.tsx` — slot cards without «Байк А / Б» headers: tap-to-activate, top-right `контур` checkbox, `Подробнее ›` and the full-width `[ − ] M (54) [ + ]` stepper (`selectionChanged()` haptics).
* `modules/geometry/components/BikeOverlaySvg.tsx` — auto-scaled BB-aligned overlay: scale / viewport recomputed from the drawn geometries so a small road frame and an XL MTB both fit.
* `modules/geometry/components/FitDiagnostics.tsx` + `modules/geometry/services/diagnostics.ts` — «Примерить на себя»: clickable `›` cards for the checked bikes only plus `personalTips` for the sheet.
* `modules/geometry/components/GeometrySheet.tsx` — geometry bottom sheet: highlighted «Персональные советы по посадке» block on top, `FrameInsight` + `СТЭК / РИЧ / ЕТТ` grid, commercial CTA with `erid` at the bottom.
* `modules/geometry/components/FrameInsight.tsx` / `CompareVerdict.tsx` — real height window + STR verdict, and the clean Russian delta lines (`Стэк` / `Рич`, no duplicated words).
* `modules/geometry/hooks/useBikeMatches.ts` — debounced 400 ms `POST /api/v1/geometry/match` (matches + `dream_bike`, failures degrade to an empty list).
* `modules/geometry/hooks/useFrameCatalog.ts` — `GET /api/v1/geometry/frames` with loading / error state.
* `modules/geometry/services/mappers.ts` — snake_case → camelCase mappers, `MATCH_URL` / `FRAMES_URL`, `buildMatchPayload`.
* `modules/geometry/math/fitTerms.ts` — enforced RU terminology (`СТЭК`, `РИЧ`, «Нога цепляет колесо (оверлап)», «Индекс рук», `ЕТТ (верхняя труба)`), discipline / posture labels, the traffic-light `POSTURE_TONES` (`#EF4444` / `#F59E0B` / `#10B981`) and `russifyGeometryText`.
* `modules/geometry/math/compareText.ts` — `buildCompareVerdict` (two clean delta sentences) and `buildCompareHeadline`.
* `modules/geometry/types/geometry.types.ts` — Core TypeScript interfaces and enums (`FrameFamily` groups every size of one `brand + model + model_year`).
* `modules/geometry/math/constants.ts` — Discipline coefficients (Road, Gravel, MTB) and thresholds.
* `modules/geometry/math/calculator.ts` — Core anthropometric fit engine (Stack, Reach, saddle, cranks, stem, toe overlap).
* `modules/geometry/math/comparator.ts` — Frame delta calculator and "Try on me" scoring.
* `modules/geometry/math/__tests__/calculator.test.ts` — Vitest unit tests with 15 reference profiles.
* `modules/geometry/components/BikeSvgVisualizer.tsx` — SVG frame renderer (`СТЭК` / `РИЧ` callouts + dual BB-aligned overlay).
* `modules/geometry/components/FrameMarketBadge.tsx` — Neutral «Архив / Вторичка» pill; renders nothing for current-market frames and is never mounted on Body Fit cards.
* `modules/geometry/services/frameIndex.ts` — catalog indexing (pure): `buildFamilies` (`brand + model + model_year` → sizes ascending by stack), `filterFamilies` (`FRAME_FILTERS`, ±`FIT_WINDOW_MM` 18 mm for «Под мой рост»), `familyOf`, `pickSize`, `sizeIndex`, `stepSize`, `brandOptions` / `modelOptions` for the cascading picker.
* `modules/geometry/math/frameMarket.ts` — `formatFrameTitle` (`Merida Big.Nine 500 (2018)`), `isArchiveFrame`, the RU/EN badge labels (`ARCHIVE_BADGE_LABEL`, `ARCHIVE_SHORT_LABEL`); unit-tested in `math/__tests__/frameMarket.test.ts`.
* `shared/config/appConfig.ts` — Build-time config (`VITE_API_URL`, `CREATE_INVOICE_URL`, `VITE_BOT_USERNAME`, `FRAME_FEEDBACK_BOT_URL`, `YM_COUNTER_ID`) plus the exported `readEnvString` helper; `frontend/.env.example` lists the variables.
* `shared/analytics/metrika.ts` — Privacy-safe Metrika bootstrap: `getMetrikaCounterId` (digits `^\d{4,12}$` only), `isMetrikaEnabled` (`import.meta.env.PROD` + valid id), `initMetrika` (injects `mc.yandex.ru/metrika/tag.js` with `clickmap/trackLinks/accurateTrackBounce/webvisor` and a `sanitizeUrl()` `url`), `sanitizeUrl` (`origin + pathname`, drops query and `#tgWebAppData`), `trackHit` (SPA virtual pageview), `sendReachGoal`, `isMetrikaDebugEnabled` (`?_ym_debug=1`), `MetrikaGoal` / `MetrikaParams` types.
* `shared/analytics/trackEvent.ts` — `trackEvent(goal, params?)`: never throws (`try/catch` + `window.ym` guard), keeps only `brand|model|size|discipline|mode|stars_amount` (`sanitizeParams`, 64-char cap) and logs to console under `?_ym_debug=1`.
* `shared/analytics/useCalcUsedGoal.ts` — `calc_used` goal debounced 2 500 ms after the last height / inseam / discipline change (the default first paint is not tracked).
* `shared/analytics/__tests__/trackEvent.test.ts` — 14 Vitest cases: param whitelist, truncation, URL sanitization (no `#tgWebAppData`), counter-id validation, blocked-tag / no-window / throwing-counter silence, debug logging.
* `modules/commercial/services/slot.ts` — `fetchCommercialSlot` (`GET /api/v1/config/commercial-slot`, inactive or blank slot → `null`), `renderSlotText` (`{brand} {model} {size} {discipline}`), `buildSlotUrl` (`{brand} {model} {size} {query} {erid}`, http(s)-only), `buildSlotGoUrl` (`/go` fallback — bike context only), `extractErid` and `postSlotClick` (`POST /api/v1/analytics/slot-click`, `keepalive`).
* `modules/commercial/components/CommercialSlotCta.tsx` — UI v2 commercial CTA inside the results card / geometry sheet: hidden when `is_active !== true`, substitutes the bike context into `button_text_template`, fires `cpa_button_click`, posts the CTR row, opens the advertiser URL with `Telegram.WebApp.openLink` and prints the `erid` label as 10px muted text under the button.
* `modules/commercial/hooks/useCommercialSlot.ts` — reads `GET /api/v1/config/commercial-slot` once and exposes `isActive` / `eridLabel` / `openGo(ctx)` (`cpa_button_click` goal → `POST /analytics/slot-click` → `/api/v1/go` through `openLink`) for the `💸` buttons.
* `modules/geometry/components/ShareResultButton.tsx` — «Поделиться»: builds the plain-text fit summary + bot link (`buildShareText`, `СТЭК` / `РИЧ` wording), copies it via `navigator.clipboard` with an `execCommand` fallback and reports `share_copied` (`size`, `discipline`).
* `modules/payments/types/payments.types.ts` — `StarsDonationOutcome`, `StarsPaymentStatus` and the `PRESET_STAR_AMOUNTS` tiers (25 / 50 / 150 ⭐).
* `modules/payments/services/invoice.ts` — Stars invoice HTTP client (`POST /api/v1/payments/create-invoice`), amount bounds 1–2500, timeout, typed `StarsError`.
* `modules/payments/services/webAppBridge.ts` — Structural `window.Telegram.WebApp` bridge: `openInvoice` sheet (+ promise/callback), `openTelegramLink` fallback.
* `modules/payments/services/stars.ts` — `openStarsDonation(amount)` orchestration, environment guards, re-export of the public invoice API.
* `modules/payments/services/__tests__/stars.test.ts` — Vitest suite for invoice request, outside-Telegram, unsupported client, paid/cancelled/pending and failure paths.
* `modules/payments/components/StarsDonationCard.tsx` — Stars support block with preset buttons and one inline outcome banner ("Спасибо за поддержку проекта! ⭐️" on `paid`).
* `modules/payments/components/FrameFeedbackButton.tsx` — "📸 Прислать фото рамы / Написать автору" deep link into the bot (`?start=frame`).
* `modules/payments/components/SupportFooter.tsx` — Footer wrapper rendering the donation block plus the feedback action on both tabs.
