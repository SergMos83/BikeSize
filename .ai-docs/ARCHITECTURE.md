## Files to Create / Modify

### Infrastructure & Root
* `docker-compose.yml` — Orchestrates FastAPI backend, Telegram bot worker, PostgreSQL database, and Nginx/Vite frontend.
* `.env.example` — Template for Telegram Bot Token, Postgres DSN, LLM API keys, and Admin Chat ID.

### Backend (Python 3.12 + FastAPI + Aiogram 3 + SQLAlchemy 2.0)
* `backend/app/main.py` — FastAPI entry point, CORS configuration for Telegram WebApp, and router registration.
* `backend/app/core/config.py` — Pydantic settings management for environment variables.
* `backend/app/core/security.py` — Validation of Telegram WebApp `initData` HMAC-SHA256 signature.
* `backend/app/db/session.py` — Async SQLAlchemy engine and session dependency injection.
* `backend/app/modules/geometry/models.py` — SQLAlchemy ORM models (`FrameGeometry`, `UserReputation`, `FitAnalyticsLog`).
* `backend/app/modules/geometry/schemas.py` — Pydantic v2 request/response DTOs and LLM structured output schemas.
* `backend/app/modules/geometry/services/sanity_check.py` — Geometric lie detector validating Stack/Reach bounds, angles (62–78°), and size monotonicity (`L > M`).
* `backend/app/modules/geometry/services/matching.py` — SQL queries for ±10–15 mm Stack/Reach matching, brand sizing badges, and Dream Bike pairing.
* `backend/app/modules/geometry/services/crowdsourcing.py` — Multimodal LLM screenshot-to-JSON parser, quarantine saving (`pending`), and reputation updates.
* `backend/app/modules/geometry/services/card_generator.py` — Pillow-based image generator creating viral "Dream Bike" comparison cards.
* `backend/app/modules/geometry/services/calibration.py` — Background job recalculating brand sizing offsets and updating auto-badges.
* `backend/app/modules/geometry/router.py` — REST API endpoints (`/match`, `/frames`, `/crowdsource`, `/dream-card`, `/analytics`).
* `backend/app/bot/handlers/moderation.py` — Aiogram 3 inline-button callbacks (`approve:{id}`, `reject:{id}`, `ban:{user_id}`) for the admin chat.

### Frontend (React 18 + TypeScript + Vite + Tailwind CSS)
* `frontend/src/shared/telegram/useTelegram.ts` — Hook wrapping `@twa-dev/sdk` for `initData`, theme colors, haptic feedback, and deep-linking.
* `frontend/src/modules/geometry/types/geometry.types.ts` — TypeScript interfaces mirroring backend Pydantic schemas.
* `frontend/src/modules/geometry/math/constants.ts` — Discipline multipliers (Road, Gravel, MTB), crank step thresholds, and extreme height limits.
* `frontend/src/modules/geometry/math/calculator.ts` — Pure client-side engine calculating Stack, Reach, saddle height, cranks, stem, and toe overlap.
* `frontend/src/modules/geometry/math/comparator.ts` — Frame-to-frame delta calculator (mm to riding feel) and "Try on me" fit scoring.
* `frontend/src/modules/geometry/math/__tests__/calculator.test.ts` — Vitest suite with 15 reference anthropometric profiles to prevent AI regression.
* `frontend/src/modules/geometry/components/BikeSvgVisualizer.tsx` — Pure SVG component for single-frame callouts and dual-frame BB-aligned overlay.
* `frontend/src/modules/geometry/components/RiderInputForm.tsx` — Basic sliders (height, inseam, unknown toggle) and Pro-mode spoiler (arm span, flexibility, shoe size).
* `frontend/src/modules/geometry/components/FitResultView.tsx` — Displays target metrics, matched bikes, expert badges, Dream Bike share button, and tire pressure link.
* `frontend/src/modules/geometry/components/CompareBikesView.tsx` — UI for "Explain the frame" and "Compare two bikes" tabs.

---

## Contracts & Data Models

### Database Schema (`backend/app/modules/geometry/models.py`)
```sql
CREATE TABLE frame_geometries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    brand VARCHAR(64) NOT NULL,
    model VARCHAR(128) NOT NULL,
    discipline VARCHAR(16) NOT NULL, -- 'road' | 'gravel' | 'mtb'
    size_label VARCHAR(16) NOT NULL, -- 'S', 'M', '54', etc.
    stack_mm INTEGER NOT NULL,
    reach_mm INTEGER NOT NULL,
    ett_mm INTEGER NOT NULL,
    claimed_min_height_cm INTEGER NOT NULL,
    claimed_max_height_cm INTEGER NOT NULL,
    sta_deg NUMERIC(4,1),
    hta_deg NUMERIC(4,1),
    standover_mm INTEGER,
    wheelbase_mm INTEGER,
    is_dream_benchmark BOOLEAN DEFAULT FALSE,
    moderation_status VARCHAR(16) NOT NULL DEFAULT 'pending', -- 'pending' | 'approved' | 'rejected'
    author_telegram_id BIGINT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_frames_matching ON frame_geometries (discipline, moderation_status, stack_mm, reach_mm);

CREATE TABLE user_reputation (
    telegram_id BIGINT PRIMARY KEY,
    approved_count INTEGER DEFAULT 0,
    rejected_count INTEGER DEFAULT 0,
    trust_level VARCHAR(16) DEFAULT 'standard', -- 'banned' | 'standard' | 'trusted'
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE fit_analytics_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    discipline VARCHAR(16) NOT NULL,
    height_cm INTEGER NOT NULL,
    inseam_cm INTEGER NOT NULL,
    target_stack_mm INTEGER NOT NULL,
    target_reach_mm INTEGER NOT NULL,
    matches_found INTEGER NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### API & Function Contracts
```python
# Backend Signatures (Python / FastAPI)
def validate_geometry_sanity(frames: list[FrameCreateDTO]) -> tuple[bool, list[str]]: ...

async def find_matching_bikes(
    db: AsyncSession, stack_mm: int, reach_mm: int, discipline: DisciplineEnum
) -> MatchResponseDTO: ...

async def parse_and_quarantine_screenshot(
    db: AsyncSession, image_bytes: bytes, telegram_id: int
) -> CrowdsourceResultDTO: ...

def render_dream_bike_card(user_bike: FrameDTO, dream_bike: FrameDTO) -> bytes: ...
```

```typescript
// Frontend Math Signatures (TypeScript)
export function calculateRiderFit(profile: RiderProfile): FitCalculationResult;

export function compareFrames(
  frameA: FrameGeometry,
  frameB: FrameGeometry,
  rider?: FitCalculationResult
): FrameComparisonResult;
```

---

## Edge Cases & Error Handling

* **Extreme Height (`< 150 cm` or `> 205 cm`)**: `calculateRiderFit` clamps multipliers to safe boundary constants, sets `warnings: ['EXTREME_HEIGHT']`, and renders an advisory banner for custom component setup.
* **Body Disproportion (Stack vs. Reach Conflict)**: If target Stack maps to size `M` while target Reach maps to `XL` (`delta > 1 size step`), `calculator.ts` enforces Reach-priority sizing (`L`), attaches `DISPROPORTION_REACH_PRIORITY`, and recommends spacer/stem adjustments.
* **Between Sizes ("Стык ростовок")**: When target metrics fall within `±4 mm` of the midpoint between two adjacent sizes, `secondarySizeLabel` is populated; UI displays both options explaining agility (smaller) vs. stability (larger).
* **Empty Database Match**: If `find_matching_bikes` finds `0` approved models within `±15 mm`, backend logs the demand gap in `fit_analytics_logs` and returns an empty list; frontend hides the bike carousel and emphasizes raw `targetStackMm` / `targetReachMm` for manual search.
* **Crowdsourcing Security & Quarantine**:
  * Requests with invalid Telegram `initData` fail fast with `HTTP 401`.
  * Users with `trust_level == 'banned'` receive `HTTP 403` before invoking the LLM API.
  * Submissions failing `validate_geometry_sanity` (e.g., `HTA` outside `62–78°`, `Stack <= Reach`, or non-monotonic sizes `L <= M`) are auto-rejected without notifying admins, incrementing `rejected_count`.
* **Ecosystem Handshake**: Deep-link button passes `discipline` and `bike_model` via Telegram `startapp` query parameter to the Tire Pressure module, falling back cleanly to default inputs if parameters are missing.
