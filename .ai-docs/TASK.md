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

