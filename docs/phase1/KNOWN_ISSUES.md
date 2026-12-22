# Phase 1 Known Issues / Remaining Risks

## P0 Critical
- None confirmed.

## P1 High
- None confirmed.

## P2 Medium
- `src/components/consistency/app.tsx` remains large (functionally improved, not fully decomposed).
- Upstream npm audit vulnerabilities remain (15 total / 7 prod-only). No force upgrades applied; see `docs/phase1/DEPENDENCY_REVIEW.md`.

## P3 Low
- Windows symlink capability tests skip under EPERM (run where symlinks are permitted).
- Rest timer recovers on app open/refresh; browser background alarm/notification is not guaranteed.
- Playwright `context.setOffline(true)` reload method was unreliable for this SW scenario; real server-down offline verification passed.
