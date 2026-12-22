# Test Report (Phase 1 Final)

## Automated
- JS tests (`npm test` JS portion): 197 tests, 195 passed, 0 failed, 2 skipped (Windows symlink EPERM capability skips in `with-app-env.test.mjs` and `check-auth-invariant.test.mjs`).
- TS tests: 80 passed, 0 failed, 0 skipped.
- Fitness-specific: 17 passed (included in TS total).
- Total automated unique: 277 (197 JS + 80 TS).

## Regressions (final build)
- Storage: 7/7 PASS (`scripts/phase1-storage-regression.mjs`).
- Browser matrix: 48/48 PASS (`scripts/phase1-browser-matrix.mjs`).
- Multitab: 8/8 PASS (`scripts/phase1-multitab-regression.mjs`).
- Offline regression: 8/8 PASS, run twice consecutively (`scripts/phase1-offline-regression.mjs`).

## Typecheck / Lint / Build
- `npm run typecheck`: PASS
- `npm run lint`: PASS
- `$env:DATABASE_URL=''; npm run build`: PASS (`db:migrate` skipped because `DATABASE_URL` not set)

## Evidence
- `docs/phase1-final/evidence/storage-regression-results.json`
- `docs/phase1-final/evidence/browser-matrix-results.json`
- `docs/phase1-final/evidence/multitab-results.json`
- `docs/phase1-final/evidence/offline-results.json`
