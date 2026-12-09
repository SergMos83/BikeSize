# Core Constraints & Token Economy
- **Language**: Think, plan, and write all internal docs (`TASK.md`, `CHANGELOG_AI.md`), code comments, and logs strictly in concise English. Reply to the user in Russian ONLY when summarizing or asking for approval.
- **Token Economy**: Zero conversational filler. Output targeted edits (`replace_in_file`) with 3-5 lines of context. Never rewrite full files unless creating new ones.

# Strict Modularity (250 LOC Limit)
- **Max File Length**: No source code file may exceed **250 lines of code (LOC)**.
- **Single Responsibility**: Every module/file must do one clear job (routing, business logic, DB queries, UI components).
- **Refactor Rule**: If a task pushes a file over 250 LOC, split it into sub-modules using the `modular-splitter` skill.

# Context, Verification & Role Boundaries
- **Map First**: Always check `.ai-docs/CODEBASE_MAP.md` before searching the repo.
- **No Blind Reading**: Never read files > 250 LOC completely. Use `search_files` to find exact line numbers first.
- **Self-Verification**: After each code edit in Act mode, immediately run the project's linter/unit tests before marking the step `[x]` in `TASK.md`.
- **Role Boundaries**:
  - `.ai-docs/SPEC.md` and `.ai-docs/ARCHITECTURE.md` are READ-ONLY.
  - Only **Tech Lead** (Plan mode) writes `.ai-docs/TASK.md`.
  - Only **Coder** (Act mode) modifies source code and checks `[x]` in `TASK.md`.

# Execution Gate (Auto vs Manual)
- **Small Atomic Tasks (<= 4 simple steps, < 3 files touched)**: Proceed autonomously across all steps in Act mode without stopping.
- **Large Features (> 4 steps, DB/API schema changes, or new modules)**: Stop after writing `TASK.md`. Output a brief Russian summary (3-5 bullets) and wait for user approval.
