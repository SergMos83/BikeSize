# Воркфлоу закрытия фичи (/finish-task)

# Workflow: Finish Task & Compress Memory
Execute these steps sequentially to close the current feature and reset workspace context for the next task.

## Steps
1. **Verify Approval**: Read `.ai-docs/TASK.md` and confirm `## Review Verdict` contains `APPROVED`. If not, stop and inform the user in Russian.
2. **Compress to Episodic Memory**:
   - Append a concise 3-line summary to `.ai-docs/CHANGELOG_AI.md`:
     `### [YYYY-MM-DD] - [Feature Name]`
     `- Summary: [1 sentence on what was built]`
     `- Files: [comma-separated list of modified/created files]`
3. **Update Codebase Map**:
   - Run `python scripts/update_map.py` in the terminal to refresh `.ai-docs/CODEBASE_MAP.md`.
4. **Reset Working Files**:
   - Clear `.ai-docs/TASK.md`, `.ai-docs/SPEC.md`, and `.ai-docs/ARCHITECTURE.md` back to empty placeholders (`# Ready for next task`).
5. **Report**:
   - Tell the user in Russian: «Задача закрыта, память сжата в CHANGELOG_AI.md, карта кода обновлена. Можно открывать новый чат (+) для следующей фичи».
