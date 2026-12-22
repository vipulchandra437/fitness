# Phase 1 Test Report

## Test count reconciliation

| Suite | Discovered/Executed | Passed | Failed | Skipped | Notes |
|---|---:|---:|---:|---:|---|
| JS scripts (`node --test scripts/*.test.mjs`) | 197 | 195 | 0 | 2 | 2 skips are Windows symlink EPERM capability-only. |
| TS tests (`node --experimental-strip-types --test ...`) | 80 | 80 | 0 | 0 | Includes 5 existing app-data/auth/preview tests + 17 consistency tests. |
| Fitness-specific (`src/lib/consistency/consistency.test.ts`) | 17 | 17 | 0 | 0 | Included in TS count above (not double-counted in totals). |
| Browser regression (`scripts/phase1-browser-regression.mjs`) | 17 workflow checks | 15 initial + 2 re-verified | 0 product failures | 0 | Initial BROWSER-007 locator ambiguity and BROWSER-012 Playwright-offline-method issue; both passed on corrected/realistic verification. |
| Total unique automated checks | 277 (197 JS + 80 TS) + 17 browser workflow checks | 275 + 17 browser pass | 0 | 2 | No double-counting: fitness tests counted inside TS total. |

## Baseline (before fixes)
- `npm run typecheck`: PASS
- `npm test`: 59 passed (TS subset only as previously configured) / JS suite existed but was not reconciled in prior report
- `npm run lint`: FAIL (1 error, 4 warnings)

## Final verification
- `npm run typecheck`: PASS
- `npm test`: PASS (JS 195 pass/2 skip; TS 80 pass)
- `npm run lint`: PASS (0 errors, 0 warnings)
- `$env:DATABASE_URL=''; npm run build`: PASS (Vite build + migrate skip)

## New regression coverage
- Dates/timezone boundaries, kg/lb conversion, validation, volume/PR/progression, streak/weekly, plan constraints, backup validation, store draft/session behavior.

## Browser/offline evidence
- See `docs/phase1/BROWSER_TEST_REPORT.md`
- See `docs/phase1/OFFLINE_TEST_REPORT.md`
- Screenshots: `docs/phase1/screenshots/`
