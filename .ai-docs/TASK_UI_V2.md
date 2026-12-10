# Task [T24]: Final UI v2 Migration (Unified Design System + Russian Terminology + 525-Frame Catalog)

## Objective
Migrate the BikeSize frontend UI to the finalized UI v2 visual system (matching `TirePressureCalc`), while strictly preserving all existing business logic, API integrations, analytics (`[T23]`), commercial slot (`[T22]`), Stars donations (`[T16]`), and all 45+ Vitest unit tests.

## Mandatory Guardrails
1. **Do NOT rewrite or break existing logic modules**: Keep `calculator.ts`, `comparator.ts`, `frameMarket.ts`, `stars.ts`, `slot.ts`, `metrika.ts`, `trackEvent.ts`, and `useCalcUsedGoal.ts` intact. Wire the new UI directly to them and real backend endpoints (`/api/v1/geometry/...`, `/api/v1/config/commercial-slot`, `/api/v1/go`).
2. **Strict Modularity (`< 250 LOC` per file)**: Every single file in `frontend/src/` MUST be strictly under 250 lines of code. Decompose into clean atomic components (SVG blueprints, vertical sliders, cascading search, bike slot cards, geometry bottom sheet, garage profiles).

## 1. Visual System, Safe-Area & Windows 11 Tabs
- **Theme**: Deep dark theme by default (`#0B0C0E` bg, `#15171B` cards, `#23262D` borders, `#2E8BE6` blue accent) + full Light theme (`#F2F3F5` bg, `#FFFFFF` cards, `#E5E7EB` borders) synced with `Telegram.WebApp.colorScheme` and header toggle (`☀️ / 🌙`).
- **Telegram Safe-Area**: Top padding (`pt-12` / `env(safe-area-inset-top)`) on scrollable views so Telegram's circular Close (`X`) button never overlaps titles or cards while scrolling.
- **Windows 11 Folder-Style Tabs (`Подбор размера` | `База и сравнение`)**:
  - Raised folder-tab look (`rounded-t-xl`, top/side border, seamless bottom connection with active screen background).
  - **Do NOT render a blue accent bar on the top edge of the active tab.**
  - Trigger `compare_tab_opened` + sanitized `trackHit` on switching to `База и сравнение`.
- **Haptics**: Trigger `Telegram.WebApp.HapticFeedback.impactOccurred('light')` on measurement steppers and `selectionChanged()` on frame size steppers.

## 2. Russian Terminology & Merged Segmented Controls
- Replace English jargon across all UI labels:
  - `Stack` → **`СТЭК` / `Стэк`**
  - `Reach` → **`РИЧ` / `Рич`**
  - `Toe Overlap` → **`Нога цепляет колесо (оверлап)`**
  - `Ape Index` → **`Индекс рук`**
  - `Top Tube (ETT)` → **`ЕТТ (верхняя труба)`**
- **Merged Segmented Controls** (full-width unified pills without gaps):
  - Disciplines: `Шоссе` | `Грэвел` | `МТБ`
  - Mode: `Базовый` | `Pro` (fires `pro_mode_opened` goal)
  - Traffic-light Posture: `Спорт` (rose `#EF4444`) | `Баланс` (amber `#F59E0B`) | `Комфорт` (emerald `#10B981`).

## 3. Tab 1: «Подбор размера» (Body Fit)
- **Smart Mini-Garage Profile Bar (`localStorage`)**:
  - Single compact horizontal bar (do NOT render a 3-button row):
  - **When only 1 profile exists (default)**: display static label `Мой профиль` on the left and a compact `+ Сохранить` button on the right.
  - **When 2+ profiles exist**: turn the left side into a compact dropdown `<select>` (or custom popover selector) to switch between saved profiles, keeping `+ Сохранить` (and a small delete `×` icon for extra profiles, up to 3 max) on the right.
  - Clicking `+ Сохранить` prompts for a profile name (defaulting to `Профиль 2` / `Профиль 3`) and saves current measurements into `localStorage`.
- **Symmetric 3-Column Measurements Card**:
  - Left thin vertical slider (`4px` track + `+` / `−` buttons): **`Ноги (инсим)`** (`60–105 см`).
  - Center interactive SVG human silhouette with dynamic crown/crotch dashed level lines and horizontal T-pose arm animation when adjusting `Размах рук` in Pro mode.
  - Right thin vertical slider (`4px` track + `+` / `−` buttons): **`Рост`** (`140–215 см`).
  - Single row below silhouette: checkbox `Не знаю длину ног (инсим)` + `? Как измерить с книгой` modal with SVG guide.
  - Traffic-light posture segmented control, Pro-mode 3-card `Гибкость спины` selector with mini-SVG icons (`Не достаю`, `Пальцами`, `Ладонями`), and `Размер стопы (EU)` stepper (keep `ym-hide-content` class).
- **Results Card (`#2E8BE6` border)**:
  - Large `СТЭК` & `РИЧ` numbers + recommended frame size badge + blueprint bike SVG.
  - **Aligned 3-Card Secondary Grid**: Move `мм` into card headers (`Седло, мм`, `Шатуны, мм`, `Вынос, мм`) so `100–110` never wraps to a second line.
  - `Нога цепляет колесо (оверлап)` status bar.
  - **Top-3 Matching Bikes (strictly current discipline, `is_current_market=true` from API)**:
    - Tap row body → switches to `База и сравнение` with this bike pre-selected in the blue slot.
    - Dedicated `💸` icon-button on the right next to the size badge (shown when `CommercialSlotConfig.is_active` is true) → calls `trackEvent('cpa_button_click', { brand, model, size, discipline })` and opens `/api/v1/go?brand=...&model=...&size=...&discipline=...` via `Telegram.WebApp.openLink`.
    - Single `10px` muted caption directly below the 3 rows (only rendered when `erid_label` is non-empty): `Иконка 💸 — поиск модели на Яндекс Маркете. {erid_label}`.
    - Link below: `Посмотреть все подходящие модели →` (switches to `База и сравнение` with `Под мой рост` filter chip active).
  - **50% / 50% Bottom Row** (no old «Байк мечты» box):
    - Left (50%): `Давление в шинах` (deep-link passing discipline).
    - Right (50%): `Поделиться` (copies formatted result + bot link to clipboard, fires `share_copied`, shows `Скопировано!`).
  - **Sticky Bottom Bar**: Fixed bottom pill (`Ростовка • Стэк • Рич ↑`) smooth-scrolling to results.

## 4. Tab 2: «База и сравнение» (525+ Frames Catalog & Comparison)
- **Cascading Search Card with Dynamic Slot Border**:
  - Card border automatically matches active slot below (`border-[#2E8BE6]` Blue or `border-orange-500` Orange).
  - Two linked searchable dropdown selectors: `Бренд` → `Модель (год)` (showing `Архив` badge when `is_current_market === false`).
  - Horizontal scrollable filter chips: `Под мой рост`, `Все`, `Шоссе`, `Грэвел`, `МТБ` + **trailing spacer (`<span className="w-3 shrink-0" aria-hidden="true" />`) and `pr-3`** so «МТБ» is never clipped on mobile viewports.
- **Two Bike Slot Cards (Blue top, Orange bottom — NO "Байк А / Байк Б" headers)**:
  - Tap anywhere on card body → sets slot active for search.
  - Checkbox in top-right corner → toggles frame contour visibility on SVG overlay and fit diagnostics.
  - Explicit `Подробнее ›` button → opens Geometry Bottom Sheet.
  - Full-width large size stepper: `[ − ]   M (54)   [ + ]`.
- **Auto-Scaled BB-Aligned SVG Overlay**:
  - Dynamically calculate SVG scale/bounds from active frame geometries so small road frames and large XL MTB frames both fit cleanly inside the viewport without clipping or shrinking.
- **Interactive «Примерить на себя» Diagnostics**:
  - Analyzes only checked bikes against user's measurements; renders clickable diagnostic cards (`›`).
  - Tapping a diagnostic card opens the same Geometry Bottom Sheet with a highlighted **Персональные советы по посадке** block at the top and the commercial button + `erid_label` (if non-empty) at the bottom.
- **Shared Footer**: `StarsDonationCard` + `FrameFeedbackButton` at the bottom of both tabs.

## Verification
1. `npx tsc --noEmit` — zero TypeScript errors.
2. `npx vitest run` — all 45+ unit tests pass.
3. `npm run build` — clean production bundle.
4. Every file in `frontend/src/` is strictly `< 250 LOC`.
5. Update `.ai-docs/CODEBASE_MAP.md` and `.ai-docs/CHANGELOG_AI.md`.
