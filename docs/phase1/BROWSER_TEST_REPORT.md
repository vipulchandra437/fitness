# Browser Test Report (Phase 1.1)

## Environment
- Tool: Playwright (`playwright` package) + Chromium headless shell
- Command: `node scripts/phase1-browser-regression.mjs`
- App under test: production preview (`vite preview --host 127.0.0.1 --port 4173 --strictPort`, `DATABASE_URL` unset)
- Additional verification scripts: quick screenshot capture and offline/timer spot checks (server-down simulation)

## Evidence
- Screenshots: `docs/phase1/screenshots/`
- JSON result: `docs/phase1/browser-regression-results.json`
- Key screenshots: `01-home-dashboard-*`, `02-plan-builder.png`, `03-generated-workout.png`, `04-active-workout.png`, `05-workout-draft-recovery.png`, `05b-reopen-recovery.png`, `06-rest-timer.png`, `07-invalid-workout-validation.png`, `08-completed-workout*.png`, `09-progress-dashboard.png`, `10-exercise-library.png`, `11-settings.png`, `12-backup-import.png`, `13-offline-dashboard.png`, `14-offline-workout.png`.

## Workflow matrix

| ID | Workflow | 360x800 | 390x844 | 768x1024 | 1366x768 | Notes |
|---|---|---:|---:|---:|---:|---|
| BROWSER-001 | Application startup / nav | PASS | PASS | PASS | PASS | Dashboard rendered, 5 tabs navigable, no horizontal overflow. |
| BROWSER-002 | Workout plan generation | N/A | PASS | N/A | N/A | Beginner bodyweight+dumbbells plan saved (4 days/15 exercises), persisted after refresh. |
| BROWSER-003 | Restricted equipment (barbell-only beginner) | N/A | PASS | N/A | N/A | Unsafe plan blocked with feedback; no unsafe plan saved. |
| BROWSER-004 | Invalid workout prevention | N/A | PASS | N/A | N/A | Empty/warmup-only/fractional prevented; session count unchanged. |
| BROWSER-005 | Workout draft persistence | PASS (combo) | PASS | N/A | PASS (combo) | Entered weight/reps/type survived tab navigation and resume. |
| BROWSER-006 | Refresh/reopen recovery | N/A | PASS | N/A | N/A | Draft values survived reload and new page with preserved storage; history preserved. |
| BROWSER-007 | Rest timer | N/A | PASS* | N/A | N/A | *Initial automated run failed due locator ambiguity; re-verified with corrected locator: countdown 90->85, +30s->115, reload->111 visible, skip cleared. |
| BROWSER-008 | Workout completion | PASS (combo) | PASS | N/A | PASS (combo) | Valid workout saved once; draft cleared. |
| BROWSER-009 | KG/LB conversion | N/A | PASS | N/A | N/A | 50 kg suggestion displayed as 110.2 lb; saved canonical 49.99 kg (50 kg rounded canonical). |
| BROWSER-010 | Backup/restore | N/A | PASS | N/A | N/A | JSON export/import restored sessions/measurements/plan; invalid imports (malformed/unsupported/missing/invalid exercise/duplicate session) preserved existing state. |
| BROWSER-011 | Timezone verification | N/A | PASS | N/A | N/A | Asia/Kolkata context; CSV export contained local dates 2026-12-21 and 2026-12-20 for IST boundary timestamps. |
| BROWSER-012 | Offline workout | N/A | PASS** | N/A | N/A | **Initial Playwright `context.setOffline(true)` reload method did not render (SW controlled). Real server-down simulation passed: offline reload rendered, tabs navigable, workout saved offline, persisted after reload. |

## Console/errors
- No blocking page errors observed in the recorded passing flows.
- Request failures were limited to expected/filtered cases during offline simulation; no app-crash/hydration error captured.

## Defects found during browser verification
- No new product defect confirmed. Two script issues were found and fixed during verification (timer locator ambiguity; offline simulation method). 
