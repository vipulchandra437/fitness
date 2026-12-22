# Dependency Remediation (Phase 1.2.3)

## Before
- All: 15 (2 low, 9 moderate, 1 high, 3 critical)
- Prod: 7 (2 low, 2 moderate, 1 high, 2 critical)

## After
- All: 6 (2 low, 2 moderate, 0 high, 2 critical)
- Prod: 5 (2 low, 2 moderate, 0 high, 1 critical)

## Batches
### Batch 1 (patch, applied)
- `zod` 4.6.5 -> 4.6.7 (fixes high GHSA-mrhx-c7xc-m3w5)
- `vite` 8.3.4 -> 8.3.7 (fixes critical GHSA-p4f5-76q4-ffq7)
- Result: typecheck/lint/tests/build PASS.

### Batch 2 (minor dev, applied)
- `typescript-eslint` 8.71.1 -> 8.77.0
- Result: typecheck/lint/tests/build PASS.

### Batch 3 (attempted, reverted)
- `better-auth` 1.6.33 -> 1.7.31 attempted (npm audit suggested, major=false).
- Regression: `src/lib/auth/popup.server.ts` type error (`signInWithOAuth2` missing in 1.7.x API).
- Action: restored `package.json` + `package-lock.json` from snapshot, reapplied Batches 1-2. Verified PASS.

## Not applied (remaining)
- better-auth 1.7.31: requires auth popup API compatibility fix/migration (separate controlled change).
- seroval/cross-spawn/semver: transitive; no safe direct patch applied in this phase.

## Evidence
- Before: `docs/phase1.2/dependencies/before/`
- After: `docs/phase1.2/dependencies/after/`
