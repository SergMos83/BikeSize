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
