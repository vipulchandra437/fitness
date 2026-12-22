# Phase 1 Issue Register

| Issue ID | Priority | Description | Root cause | Status | Verification evidence |
|---|---|---|---|---|---|
| FIT-001 | P0 | Active workout lost on navigation/refresh | Draft lived only in React local state | COMPLETED | Persisted `WorkoutDraft` in Zustand store; Train/Logger resume/discard/finish-clear; tests + browser BROWSER-005/006 pass |
| FIT-002 | P1 | Plan generator could emit unsafe/unrelated exercises | Equipment-only fallback ignored level/muscle/goal; names mismatched splits | COMPLETED | Constrained deterministic generator + issues result; alternatives filter by level/goal; BROWSER-002/003 pass |
| FIT-003 | P1 | Empty/invalid/warmup-only workouts could be saved | No working-set guard, weak validation, no double-submit guard | COMPLETED | Input validation + working-set requirement + warmup-only block + saving guard; tests + BROWSER-004/008 pass |
| FIT-004 | P1 | UTC/local date mixing | `dayKey()`/heatmap used UTC slicing | COMPLETED | Local `dates.ts` helpers; local calendar logic in streak/week/heatmap/export; tests + BROWSER-011 pass |
| FIT-005 | P1 | kg suggestions seeded into lb inputs | Suggestion kg value written directly to display field | COMPLETED | `seedEntry()` converts via `displayWeight`; draft stores display unit; finish converts via `toKg()`; BROWSER-009 pass |
| FIT-006 | P0 | Import replaced state without validation | JSON parsed with only minimal shape check | COMPLETED | Zod versioned backup validation, legacy acceptance, duplicate-ID checks, confirm/summary, safe failure; tests + BROWSER-010 pass |
| FIT-007 | P2 | Rest timer lost on refresh/background throttling | Local decrement interval only | COMPLETED | Persisted `restEndAt` timestamp; remaining derived from clock; BROWSER-007 re-verified pass |
| FIT-008 | P1 | PR/progression/streak edge cases | PR double-counting, bodyweight PRs rejected, 0-weight progression handling | COMPLETED | Fixed PR/session logic and progression; regression tests pass |
| FIT-009 | P1 | Offline reliability hardening/verification | Minimal SW precache/fallback | COMPLETED | SW v2 scoped cache + nav fallback + favicon precache; real server-down offline reload/render/tab nav/save verified |
| FIT-010 | P2 | Lint blocker / quality warnings | Empty catch in app-data client; unused vars | COMPLETED | Lint error fixed; touched warnings removed; lint/typecheck pass |
| FIT-011 | P2 | Existing test isolation/environment failures | PWA tests coupled to workspace `site.json`/`og.jpg`; Windows symlink EPERM | COMPLETED | PWA tests isolated with explicit `site`/`cwd`; symlink tests skip only on EPERM capability |
| FIT-012 | P1 | Windows wrapper regression (introduced during 1.0 fix) | `with-app-env.mjs` used shell for all win32 commands, breaking spaced absolute node paths | COMPLETED | Shell used only for bare command names; JS suite back to 195 pass / 0 fail / 2 skipped |
