# LocalShore AI context

This folder is the durable, account-independent project context. The repository and its current code are the source of truth; these notes are a navigation map, not proof that a remote deployment still matches. Do not put secrets, OTP codes, personal data, or full environment values here.

## Start here

1. Read root `AGENTS.md`, `AI_CONTEXT/PROJECT_MAP.md`, and the handover for the area being changed.
2. For shopper mobile work, read `apps/mobile/HANDOVER.md` and `apps/mobile/PROGRESS.md` in full. The latter preserves the production readiness audit and release blockers.
3. Check `git status --short` before edits. Preserve unrelated worktree modifications.
4. Inspect the owning source and rerun relevant checks before claiming behavior. Record verified results and limits in the handover after material work.

## Records and ownership

- `PROJECT_MAP.md`: applications, shared code, integrations, and environment boundaries.
- `DECISIONS.md`: accepted architecture and current user approval gates.
- `apps/mobile/PROGRESS.md`: chronological audit, findings, verification, work status.
- `apps/mobile/HANDOVER.md`: exact continuation instructions, preview steps, blockers.
- `AGENTS.md` and `apps/mobile/AGENTS.md`: agent instructions for any AI account working from this repository.
- `COMMUNITY_BROADCASTS.md`: 2026-12-02 broadcast implementation and deployment gaps.

When context changes, edit the smallest owning document and add a dated entry. Never erase unresolved findings to make a status look complete.
