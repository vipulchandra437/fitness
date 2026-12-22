# Test Results

## JS (node --test scripts/*.test.mjs)
- Final clean copy: 197 discovered, 195 pass, 0 fail, 2 skipped (Windows symlink EPERM capability), 0 cancelled.

## TS (node --experimental-strip-types --test ...)
- Final clean copy: 83 pass, 0 fail (includes 17 consistency/fitness tests and 3 new auth API compat tests).

## Added regression test
- `src/lib/auth/auth-api-compat.test.ts`
  - verifies better-auth 1.7.31 `signInSocial` API exists.
  - verifies synthetic genericOAuth initiation returns redirect URL (no real provider).
  - verifies unknown provider rejected.

## Regressions
- Storage: 7/7 PASS (`docs/phase1-final/batch-a/evidence/storage-regression-results.json`)
- Browser matrix: 48/48 PASS (`docs/phase1-final/batch-a/evidence/browser-matrix-results.json`)
- Multitab: 8/8 PASS on rerun; first run had 1 transient navigation timeout (`MULTITAB-004`) (`docs/phase1-final/batch-a/evidence/multitab-results.json`)

## Build/lint/typecheck
- Typecheck: PASS
- Lint: PASS
- Build (`$env:DATABASE_URL=''; npm run build`): PASS
