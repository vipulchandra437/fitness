# Phase 1 Baseline Audit

## Project
- Name: Consistency (fitness tracking PWA)
- Root: `D:\Project Work\my fitness app`
- Stack (actual): React 19, TypeScript, TanStack Start/Router, Vite 8, Tailwind CSS 4, Zustand (persist), Recharts, Lucide React, Zod, localStorage via Zustand persist, service worker (`public/sw.js`), npm.
- No git repo.

## Active app entry points
- Route: `src/routes/index.tsx` -> `ConsistencyApp` (`src/components/consistency/app.tsx`)
- Root shell: `src/routes/__root.tsx`
- Styles: `src/styles.css`
- State: `src/lib/consistency/store.ts` (`consistency.v1` localStorage key)
- Domain logic: `src/lib/consistency/logic.ts`, `plan.ts`, `exercises.ts`, `types.ts`

## Baseline commands (before fixes)
- `npm ci`: completed (existing lockfile). Windows reported non-blocking tar warnings; packages installed.
- `npm run typecheck`: PASS.
- `npm test`: PASS (59 passed, 0 failed) for the configured script (`scripts/**/*.test.mjs` + 5 TS tests). No dedicated consistency tests existed.
- `npm run lint`: FAIL (1 error, 4 warnings).
  - Error: `src/lib/app-data/client.server.ts` empty catch block (`no-empty`).
  - Warnings: `artifacts/consistency/src/app/layout.tsx` react-refresh export warning; `src/components/consistency/app.tsx` unused `today` and hook-dependency warnings.
- `npm run build`: not run as full script before fixes (build runs db migrate); `db:migrate` safely skips with no `DATABASE_URL`. Production build was verified after fixes with `DATABASE_URL` unset.

## Confirmed issues (investigated)
- FIT-001 P0: Active workout was local React state (`Train`/`Logger`); navigation/refresh lost it. No draft persistence.
- FIT-002 P1: `generatePlan()` fallback ignored level/muscle/goal and could emit unrelated/advanced exercises; names mismatched some splits; alternatives ignored level/goal.
- FIT-003 P1: Finish allowed empty/invalid submissions (reps 0 allowed by validation, no "at least one working set" guard, no double-submit guard). Warm-up-only could be saved as workout.
- FIT-004 P1: `dayKey()` used UTC `iso.slice(0,10)`; heatmap also sliced UTC; weekly/streak/calendar logic depended on UTC day keys.
- FIT-005 P1: Suggested weights were stored kg but seeded directly into display inputs (lb showed kg numbers). Placeholders converted correctly but seeded values did not.
- FIT-006 P0: Import accepted any JSON with `sessions` array and replaced state without schema validation, versioning, confirmation, or duplicate/semantic checks.
- FIT-007 P2: Rest timer used local decrement interval only; refresh/navigation lost timer.
- FIT-008 P1: PR counting could count multiple PRs in one session; bodyweight PRs were rejected (`weight <= 0`); progression/start messaging mishandled 0-weight cases; import/export date handling used UTC slices.
- FIT-009 P1: SW was minimal (v1, only `/` precached, no favicon precache, generic offline message). Cache scope was already app-owned.
- FIT-010 P2: Existing lint error in app-data client; consistency app had lint warnings.
- FIT-011 P2: PWA head-injector tests were not isolated from workspace `src/lib/og/site.json` and `public/og.jpg`, causing false failures in this workspace. A Windows-only symlink-permission test also failed with EPERM.

## Unconfirmed / not reproduced as product bug
- The previously reported "8 automated tests failed" was not reproduced on the configured baseline command before fixes; baseline script tests/TS tests passed. The workspace-specific PWA metadata isolation failures and Windows symlink EPERM were observed during Phase 1 verification and fixed as test-isolation/environment-capability issues.
