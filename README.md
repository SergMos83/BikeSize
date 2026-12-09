# AI-Driven Modular Project Template

Universal starter boilerplate for token-efficient, multi-agent development using Web LLMs + Cline (VS Code).

## Pipeline & Roles
1. **Web Brainstormer** (Browser): Refines idea -> outputs `.ai-docs/SPEC.md` (using `.ai-docs/prompts/WEB_AGENTS.md`).
2. **Web Architect** (Browser): Designs structure -> outputs `.ai-docs/ARCHITECTURE.md`.
3. **Local Tech Lead** (`Plan` mode, Reasoning model): Uses `tech-lead` skill -> breaks architecture into atomic steps in `.ai-docs/TASK.md`.
4. **Coder + Unit Tester** (`Act` mode, Fast model): Executes steps, runs unit tests/linters, obeys **250 LOC max per file**.
5. **Independent Reviewer** (New chat `+`, `Plan` mode): Run `/review` -> verifies `git diff` against `SPEC.md`. If issues found -> run `review-fixer` skill in `Act` mode.
6. **Close Iteration**: Run `/finish-task` -> compresses history into `.ai-docs/CHANGELOG_AI.md`, updates `CODEBASE_MAP.md`, resets `TASK.md`.

## Quick Commands
- `python scripts/update_map.py` — Rebuild `.ai-docs/CODEBASE_MAP.md` and check 250 LOC limits.
- `/review` — Run QA & Security acceptance check in a fresh Cline chat.
- `/finish-task` — Archive task summary and reset workspace for next feature.
