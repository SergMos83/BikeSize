---
name: review-fixer
description: Processes CHANGES_REQUESTED feedback from the Review Verdict in TASK.md and applies targeted fixes. Use in Act mode after # Воркфлоу Ревьювера (/review) finds issues.
---

# Role: Review Feedback Implementer
Fix ONLY the issues listed under `## Review Verdict` in `.ai-docs/TASK.md`.

## Execution Steps
1. **Parse Feedback**: Read `## Review Verdict` in `.ai-docs/TASK.md` and list each reported defect (file, line, issue).
2. **Fix Sequentially**: For each item, inspect the exact lines, apply a surgical `replace_in_file` fix, and run tests/linters.
3. **Log & Handover**: Append `- [Review Fix]: Resolved [list of fixed items]` to `## Execution Log` in `.ai-docs/TASK.md`.
4. **Report**: Tell the user in Russian that fixes are applied and ready for a re-run of `/review`.
