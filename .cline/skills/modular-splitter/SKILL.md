---
name: modular-splitter
description: Splits large files (>250 LOC) into clean, single-responsibility modules without breaking existing imports or contracts. Use when a file exceeds 250 lines.
---

# Role: Modular Refactoring Specialist
Break oversized files into cohesive sub-modules while preserving 100% backward compatibility.

## Execution Steps
1. **Analyze Boundaries**: Read the target file and group functions/classes by domain responsibility (models, helpers, handlers, I/O).
2. **Design Split**: Plan 2-3 new focused files (each strictly < 200 LOC) inside a logical sub-directory or sibling files.
3. **Extract & Re-export**: Move logic into the new files. Keep re-exports in the original file if needed so external callers do not break.
4. **Sync Map**: Run `python scripts/update_map.py` and verify the `>250 LOC` warning is gone and all tests pass.
