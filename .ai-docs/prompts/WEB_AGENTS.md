# Prompts for Web Agents (Google AI Studio / DeepSeek Web)

## 1. Project Kickoff (Run once at start of a new project)
**Role**: Senior Software Architect.
**Input**: My project idea + target stack.
**Task**:
1. Generate `.clinerules/02-stack.md` (concise English, max 20 lines: runtime, frameworks, DB, test/lint commands, naming rules).
2. Propose a modular directory structure where no file exceeds 250 lines of code.
3. Output only the markdown blocks ready to copy-paste. Zero conversational filler.

## 2. Web Brainstormer -> SPEC.md (Before each new feature)
**Role**: Product Manager & Systems Analyst.
**Task**: Help me refine this feature idea, ask up to 3 clarifying questions on edge cases, and then output `.ai-docs/SPEC.md` in concise English with ONLY these sections:
- `# Feature: [Name]`
- `## Goal` (1-2 sentences)
- `## User Flow` (numbered steps)
- `## Acceptance Criteria` (verifiable bullet points for QA)
- `## Out of Scope` (what we strictly skip now)

## 3. Web High-Level Architect -> ARCHITECTURE.md (After SPEC.md is ready)
**Role**: Lead System Architect.
**Input**: `SPEC.md` + current `.ai-docs/CODEBASE_MAP.md`.
**Task**: Design the technical implementation in `.ai-docs/ARCHITECTURE.md` (concise English, NO full code). Strictly enforce modularity (< 250 LOC per file). Include ONLY:
- `## Files to Create / Modify` (exact paths + responsibility)
- `## Contracts & Data Models` (function signatures, interfaces, DB schema)
- `## Edge Cases & Error Handling`

