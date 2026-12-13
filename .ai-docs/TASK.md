# TASK: Stage 2 — Database, Bike Matching, Sanity Check & Crowdsourcing
**Goal**: Connect PostgreSQL, implement geometric lie detector (Sanity Check), match user metrics against real frames (±15 mm), display expert brand badges, and add LLM screenshot crowdsourcing with quarantine.
**Constraints**: Max 200 LOC per file. Mode = Act. Strictly follow `.ai-docs/ARCHITECTURE.md`.

## Tickets (Execute strictly 1 ticket per session)

### [T7] Database Layer & SQLAlchemy Models
- **Files**: `backend/app/core/config.py`, `backend/app/db/session.py`, `backend/app/modules/geometry/models.py`, `backend/requirements.txt`
- **Scope**: Async SQLAlchemy 2.0 setup (`asyncpg` / `aiosqlite` fallback for easy local dev without Docker), models `FrameGeometry`, `UserReputation`, `FitAnalyticsLog`.

### [T8] Geometric Lie Detector (`sanity_check.py`) & Seed Data
- **Files**: `backend/app/modules/geometry/services/sanity_check.py`, `backend/app/modules/geometry/db/seed.py`
- **Scope**: Validate Stack/Reach bounds, angles (`62°–78°`), size monotonicity (`L > M`), and seed 15–20 popular RF & Chinese frames (Shulz, Outleap, Format, Hagen, Twitter, Tsunami + Dream Benchmarks).

### [T9] Matching Engine, Analytics & API Endpoints
- [x] Done — 4 files written, all under 190 LOC (schemas 80 / matching 156 / router 41 / main 42).
- **Files**: `backend/app/modules/geometry/schemas.py`, `backend/app/modules/geometry/services/matching.py`, `backend/app/modules/geometry/router.py`, `backend/app/main.py`
- **Scope**: Implement `POST /api/v1/geometry/match` (finds 3–5 bikes within ±15 mm Stack/Reach, assigns badges like «Бренд маломерит» / «Спортивная посадка», pairs real Dream Bike, logs to `FitAnalyticsLog`).

### [T10] Frontend Integration (Matched Bikes & Badges UI)
- **Files**: `frontend/src/modules/geometry/types/geometry.types.ts`, `frontend/src/modules/geometry/components/FitResultView.tsx`, `frontend/src/App.tsx`
- **Scope**: Fetch real bike matches on rider metric changes (debounced 400 ms), render matched models list, expert brand badges, and pass real matched bike name into `DreamCardRequest`.

### [T25] UI / SVG geometry / state patch after local QA of UI v2
- [x] Done — `tsc` / 59 Vitest tests / `npm run build` green, every file in `frontend/src/` under 250 LOC (max 233).
- **Files (new)**: `modules/geometry/services/bikeGeometry.ts`, `modules/geometry/services/__tests__/bikeGeometry.test.ts`, `modules/geometry/components/{ProMeasurements,BikeMetricPill}.tsx`, `modules/geometry/components/__tests__/RiderSilhouette.test.tsx`.
- **Files (changed)**: `modules/geometry/components/{AppHeader,FolderTabs,BodyFitTab,MeasurementsCard,RiderSilhouette,FitControls,FitDiagnostics,CompareVerdict,CompareTab,BikeSvgVisualizer,BikeOverlaySvg}.tsx`, `shared/ui/VerticalSlider.tsx`, `shared/telegram/useTelegram.ts`, `shared/config/appConfig.ts`, `vite-env.d.ts`, `frontend/.env.example`, `index.css` + `tailwind.config.js` (tab tokens, arm transition), `modules/geometry/types/geometry.types.ts` (`Posture`, `betterFrame`), `modules/geometry/math/{fitTerms,calculator,comparator}.ts`, `modules/geometry/math/__tests__/calculator.test.ts`, `modules/geometry/services/diagnostics.ts`.
- **Scope**: new header subtitle; high-contrast folder tabs on a recessed track; `Pro-режим` checkbox moved into «Замеры тела» (Pro inputs expand in that card); symmetric single-line slider headers with the inseam dimension line on the left / height on the right, dynamic silhouette scaling and the animated arm-span T-pose badge; `posture` decoupled from `flexibility` (both feed stack / reach independently); both bike SVGs rebuilt on one BB-anchored millimetre builder (wheels on the ground, drop / flat bars, `СТЭК` / `РИЧ` pills); `VITE_TIRE_BOT_URL` deep link through `openTelegramLink`; slot-accurate diagnostic colours and a clickable verdict card in «База и сравнение».

### [T24] UI v2 visual system, real engines wiring & commercial slot
- [x] Done — 22 new frontend files, `tsc` / 45 Vitest tests / `npm run build` green, every file in `frontend/src/` under 250 LOC (max 175).
- **Files (new)**: `frontend/src/shared/theme/useTheme.ts`, `shared/ui/{SegmentedControl,ThemeToggle,VerticalSlider,Stepper}.tsx`, `modules/geometry/{math/fitTerms.ts, math/compareText.ts, services/mappers.ts, services/garageProfiles.ts, hooks/useBikeMatches.ts, hooks/useFrameCatalog.ts}`, `modules/geometry/components/{AppHeader,BodyFitTab,GarageProfileBar,MeasurementsCard,RiderSilhouette,HowToMeasureModal,FitControls,FitHighlights,FitWarnings,FitResultsCard,MatchList,DreamBikeBlock,StickySummaryBar,CompareTab,FrameSearchSelect,FrameInsight,CompareVerdict}.tsx`.
- **Files (changed)**: `frontend/src/App.tsx` (UI v2 shell, dream-card PNG round-trip removed), `index.css` + `tailwind.config.js` + `index.html` (tokens, safe-area, theme-color), `shared/telegram/useTelegram.ts` (`colorScheme`, `themeChanged`, `openExternalUrl`), `modules/commercial/{services/slot.ts, components/CommercialSlotCta.tsx}` (`buildSlotUrl`, `postSlotClick`, `erid`), `modules/geometry/components/{BikeSvgVisualizer,ShareResultButton,FrameMarketBadge}.tsx`, `modules/payments/components/{StarsDonationCard,FrameFeedbackButton}.tsx`, `modules/geometry/types/geometry.types.ts` (`FitMode`).
- **Files (deleted)**: `RiderInputForm.tsx`, `FitResultView.tsx`, `CompareBikesView.tsx`, `CatalogFrameControls.tsx` — superseded by the atomic UI v2 components.
- **Scope**: Deep dark (`#0B0C0E` / `#15171B` / `#23262D`, accent `#2E8BE6`) + light theme synced with `Telegram.WebApp.colorScheme`; Telegram top safe area; Russian terminology (`СТЭК`, `РИЧ`, «Нога цепляет колесо (оверлап)», «Индекс рук», `ЕТТ (верхняя труба)`); Body Fit with garage profiles, 3-column measurement card, Pro controls and blue-border results card; searchable comparison tab with dual-frame overlay; server-driven commercial CTA with `erid`.
- **Preserved**: `calculator.ts`, `comparator.ts`, `frameMarket.ts`, `stars.ts`, `trackEvent.ts` and all existing Vitest suites are untouched.
- [x] **T24 (final) — spec `.ai-docs/TASK_UI_V2.md` implemented** — `tsc` / 45 Vitest tests / `npm run build` green, every `frontend/src/` file < 250 LOC (max 186).
  - **Files (new)**: `modules/geometry/components/{FolderTabs,CascadingFramePicker,FilterChips,BikeSlotCard,FrameSizeStepper,BikeOverlaySvg,FitDiagnostics,GeometrySheet}.tsx`, `modules/geometry/services/{frameIndex,diagnostics}.ts`, `modules/commercial/hooks/useCommercialSlot.ts`, `shared/ui/SearchableSelect.tsx`.
  - **Files (rewritten)**: `App.tsx` (folder tabs + `ComparePreset`), `modules/geometry/components/{BodyFitTab,FitResultsCard,MatchList,GarageProfileBar,CompareTab}.tsx`, `shared/ui/{SegmentedControl,Stepper,VerticalSlider}.tsx`, `modules/geometry/components/MeasurementsCard.tsx` (single row with `? Как измерить`), `HowToMeasureModal.tsx` (SVG guide).
  - **Files (changed)**: `shared/telegram/useTelegram.ts` (`hapticImpact`), `modules/geometry/math/{fitTerms,frameMarket}.ts` (`POSTURE_TONES`, `ARCHIVE_SHORT_LABEL`), `modules/geometry/types/geometry.types.ts` (`FrameFamily`), `modules/geometry/services/garageProfiles.ts` (`upsertGarageProfile(..., name?)`), `modules/geometry/components/{FitHighlights,ShareResultButton,FitControls}.tsx`.
  - **Files (deleted)**: `DreamBikeBlock.tsx` (no «Байк мечты» box), `FrameSearchSelect.tsx` (superseded by `SearchableSelect` + `CascadingFramePicker`).

### [T27] Outline-only cyclist silhouette, big dimension badges, standing fold icons & in-box `40 EU`
- [x] Done — `tsc` / 67 Vitest tests / `npm run build` green, every `frontend/src/` file < 250 LOC (max 241).
- **Files (changed)**: `modules/geometry/services/riderFigure.ts` (outline `bodyPath`, `r=11` head + helmet dome / vent / chin straps, capsule `armPath` + shoulder pivots, `SILHOUETTE_STROKE`), `modules/geometry/components/{RiderSilhouette,SilhouetteDimensions,ProMeasurements}.tsx`, `shared/ui/Stepper.tsx`, `index.css` (`.silhouette-arm` rotation transition, dead `arm-pulse` rules removed), `modules/geometry/components/__tests__/RiderSilhouette.test.tsx`.
- **Scope**: clean `fill="none"` / `#2E8BE6` / `2.2` outline pictogram of a cyclist in a minimalist aero helmet; capsule arms with a 4 px torso gap that rotate 4° → 90° into the T-pose while «Размах рук» is dragged; 12 px bold dimension pills (`height="22"`, `rx="6"`, card background) that no longer collide with the arrows; `↔ {armSpan} см` badge at `y=6` above the helmet; standing side-profile forward-fold icons for «Гибкость спины»; foot-size stepper renders `40 EU` inside the value box.

### [T28] Reference-accurate unified outline, discipline helmets & clean deep-fold icon
- [x] Done — `tsc` / 76 Vitest tests / `npm run build` green, every `frontend/src/` file < 250 LOC (max 240).
- **Files (new)**: `modules/geometry/services/riderHelmet.ts`, `modules/geometry/components/FlexibilityIcon.tsx`, `modules/geometry/components/__tests__/FlexibilityIcon.test.tsx`.
- **Files (changed)**: `modules/geometry/services/riderFigure.ts` (single continuous `bodyPath` incl. arms + `tPoseBodyPath`, fixed horizontal proportions, `SILHOUETTE_STROKE = 2.4`, `tPoseArmY`, cm→px `armSpanHalf`), `modules/geometry/components/{RiderSilhouette,SilhouetteDimensions,ProMeasurements,MeasurementsCard}.tsx`, `index.css` (`.silhouette-arm` → `.silhouette-pose` opacity cross-fade), `modules/geometry/components/__tests__/RiderSilhouette.test.tsx`.
- **Scope**: cyclist pictogram re-drawn as the reference figure — smooth rounded shoulders flowing into ~35° arms with rounded hands and parted legs with rounded feet in one contour (no detached capsules); height scales the crown, inseam scales the crotch line, shoulders / limb thickness never widen; «Размах рук» morphs the same contour into the horizontal T-pose with the dashed span arrow below the arms and the `↔ {armSpan} см` badge above the helmet; `mtb` gets a closed full-face helmet (brow V-vents, goggle visor, chin vent), `road` / `gravel` a bare head under a vented dome with 4 oval vents and a chin strap; the 3rd «Ладонями до пола» icon is a clean standing forward fold with the head at the knees and a flat palm on the ground line.


### [T29] Velomutant / Slenderman easter egg, `is_anomaly` B2B guard, lifted `РИЧ` pill & normalized 3rd flexibility icon
- [x] Done — `tsc` / 85 Vitest tests / `npm run build` green, every `frontend/src/` file < 250 LOC (max 240).
- **Files (new)**: `modules/geometry/math/__tests__/calculatorAnomaly.test.ts`, `backend/tests/smoke_anomaly_analytics.py`.
- **Files (changed)**: `modules/geometry/math/calculator.ts` (`detectAnomaly`, `ANOMALY_*` thresholds, `isAnomaly` + `ANOMALY_PROPORTIONS`), `modules/geometry/types/geometry.types.ts`, `modules/geometry/components/FitWarnings.tsx` (playful «веломутант / Слендермен» banner replaces the dry disproportion chip, `ANOMALY_BANNER_TEXT`), `modules/geometry/services/mappers.ts` (`is_anomaly` in the match payload), `modules/geometry/services/bikeGeometry.ts` (`topPadding`), `modules/geometry/components/{BikeSvgVisualizer,BikeDimensions}.tsx` (`РИЧ` pill lifted `-17`, `TOP_PILL_CLEARANCE = 26`), `modules/geometry/components/FlexibilityIcon.tsx` (one `fill="none"` / `1.8` outline weight, no filled hand dot), `backend/app/modules/geometry/{models,schemas}.py` (`is_anomaly`), `backend/app/modules/geometry/services/matching.py`, `backend/scripts/recreate_db.py` (schema assertion).
- **Scope**: extreme anthropometrics (`inseam/height > 0.55`, `< 0.38`, or `|armSpan − height| > 25 cm`) still get a full calculation but are flagged and logged with `is_anomaly = True`; the `РИЧ {reach} мм` pill sits 11 px higher in open space above the top tube; all three «Гибкость спины» icons share identical stroke weight.
- **DB**: `velogarage.db` recreated and reseeded — `528` frames (18 built-in + 74 Outleap + 61 SHULZ + 252 six-brand + 123 Welt), `fit_analytics_logs.is_anomaly` present.


### [T30] Lift the `РИЧ` dimension line above the frame + `ⓘ` СТЭК / РИЧ tooltips
- [x] Done — `tsc` / 86 Vitest tests / `npm run build` green, every `frontend/src/` file < 250 LOC (max 241).
- **Files (new)**: `modules/geometry/components/InfoTooltip.tsx`.
- **Files (changed)**: `modules/geometry/services/bikeDimensions.ts` (`reachDimY`, `topY`, `extensions`, `DEFAULT_REACH_LIFT_MM`, `buildDimensionLines(shape, { reachLiftMm })`), `modules/geometry/components/BikeDimensions.tsx` (dashed extension guides, lifted `РИЧ` arrowed line, `REACH_PILL_GAP`), `modules/geometry/components/BikeSvgVisualizer.tsx` (`REACH_DIM_LIFT = 24`, `TOP_PILL_CLEARANCE = 50`, px→mm lift conversion), `modules/geometry/math/fitTerms.ts` (`STACK_INFO_TITLE` / `REACH_INFO_TITLE` / `STACK_EXPLANATION` / `REACH_EXPLANATION`), `modules/geometry/components/FitHighlights.tsx` and `modules/geometry/components/GeometrySheet.tsx` (`ⓘ` next to both metrics, cell `info` prop), `modules/geometry/services/__tests__/bikeDimensions.test.ts`, `modules/geometry/services/__tests__/bikeGeometry.test.ts`.
- **Scope**: the horizontal `РИЧ` arrowed line is raised 24 px above the highest drawn point (saddle / handlebar / head tube top) and closed by two vertical dashed extension guides — one continuing the BB axis through the `СТЭК` line, one from the head tube top centre; the `РИЧ {reach} мм` pill sits centred just above the lifted line and the `viewBox` headroom keeps it unclipped (pill top ≈ 7 px on road / gravel / MTB). A subtle `ⓘ` button next to `СТЭК` and `РИЧ` in the results card and the geometry sheet toggles a compact dismissible card with the plain-Russian explanation of stack / reach; the open card also closes on any outside `pointerdown` or `Escape` (global listeners installed by `useEffect`, removed on cleanup).


### [T39] Backend geometry schema v2.0 (23 fields + `city` discipline) + idempotent SQLite migration
- [x] `app/db/migrations.py` (new, 59 LOC) — `run_schema_migrations(engine)` inspects `PRAGMA table_info(frame_geometries)` and `ALTER TABLE ... ADD COLUMN` only the missing 7 fields; second boot returns `[]`.
- [x] `app/db/session.py` (44 LOC) — `init_db()` calls the migration immediately after `Base.metadata.create_all`.
- [x] `app/modules/geometry/models.py` (107 LOC) — 7 nullable contour columns on `FrameGeometry`.
- [x] `app/modules/geometry/schemas.py` (156 LOC) — `DisciplineEnum.CITY`, the 7 optional fields on `FrameImportItem` / `FrameCatalogItemDTO`.
- [x] `app/modules/geometry/services/sanity_check.py` (238 LOC) — `city` windows (`stack ≥ 480`, HTA 66–75°, STA 68–77°, ETT ≤ 715), STA ≤ 81°, optional `CONTOUR_BOUNDS` checks skipped on `null`.
- [x] `scripts/load_seeds.py` (247 LOC) — non-null contour backfill for deduped v2 rows; root seeds and `EXPECTED_CATALOG_SIZE = 1363` untouched.
- [x] `card_generator.py` / `delete_frames.py` — `ГОРОД` label + `--discipline city`.
- [x] `tests/test_schema_v2.py` (148 LOC) — migration upgrade, 23-field `city` + 16-field legacy import/API serialization, entrypoint `--bootstrap-only --strict` 1363 / 1363.
- [x] Verified: `py_compile` clean, `pytest tests` → 10 passed, 4 smoke suites green, every touched file `< 250 LOC` (`migrations.py` < 80).
- [x] `backend/seeds/v2/` validated separately: 787 rows / 68 `city`, 0 rejected families; explicit load → 787 imported, re-run → 0 imported + 1 backfill.
- [x] `.ai-docs/CODEBASE_MAP.md` + `.ai-docs/CHANGELOG_AI.md` updated.


### [T58] Two Telegram bots (`tpc` + `bikeapp`) on one webhook backend
- [x] `app/bot/config.py` — `get_configured_bots()`, `bot_token_for`, `resolve_bot`, `webhook_base_url` / `webhook_url`, `normalize_bot_name`.
- [x] `app/core/config.py` + `.env.example` — `NEW_BOT_TOKEN` / `BIKEAPP_BOT_TOKEN` alias, `WEBHOOK_BASE_URL`.
- [x] `app/bot/webhook.py` + `app/main.py` — `/webhook/{bot_name}` and `/api/v1/telegram/webhook/{bot_name}`, legacy `/webhook` → `tpc`, per-request token-bound `call_api`, `bot_name` in `dispatch_update`.
- [x] `app/bot/webhook_registry.py` + `app/bot/runner.py` — startup `setWebhook` for every configured bot (`WEBHOOK_BASE_URL` / `RENDER_EXTERNAL_URL`), silent skip locally, try/except per bot.
- [x] `app/bot/models.py` + `app/bot/repository.py` + `app/bot/bot_stats.py` — `bot_events.bot_name`, `bot_users.last_bot_name` / `bots_seen`, per-bot `/admin` metrics.
- [x] `app/bot/broadcast_draft.py` + `app/bot/broadcast_worker.py` + `app/bot/handlers_admin_actions.py` — FSM split (250 LOC cap) and per-recipient bot tokens.
- [x] `tests/test_multibot.py` + `tests/test_multibot_attribution.py` — 10 cases; `pytest tests` → 31 passed.
- [x] Verified: `pytest tests` 31 passed, `smoke_bot_launcher.py` green, fresh `entrypoint.py --bootstrap-only --strict` → 1765 / 1765 (exit 0), every touched file < 250 LOC.


- [x] `math/comparator.ts` — centre-based marketing verdict (`HEIGHT_EPSILON_CM = 2`, большемерит / маломерит / соответствует).
- [x] `backend/.../services/matching.py` — frame-centric `Рама большемерит` / `Рама маломерит` badges aligned with the frontend.
- [x] `math/riderHeight.ts` + new `math/riderHeightCurves.ts` — four calibrated curves (road ETT 0.37, gravel stack+seat, MTB reach+seat with progressive damping, city ETT+seat); downward stack penalty removed; ETT guardrail re-anchored to 530 mm / 178 cm.
- [x] `math/constants.ts` — dead multipliers / modifiers / crank list removed; `INSEAM_RATIO` is the only shared constant.
- [x] `math/__tests__/riderHeightRegression.test.ts` — all 1,630 seed frames imported; MAE road 2.97 / gravel 3.04 / MTB 3.37 / city 2.86 cm (≤ 3.5); Revolt S, Defy S, Big.Nine CF3 XXL and Roam S/XL assertions.
- [x] Verified: `npx vitest run` 162 passed, `npx tsc --noEmit` clean, `npm run build` green, backend `pytest` 10 passed; all touched files < 250 LOC.
- [x] `.ai-docs/CODEBASE_MAP.md` + `.ai-docs/CHANGELOG_AI.md` updated.

