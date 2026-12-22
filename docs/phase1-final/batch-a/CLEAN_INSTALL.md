# Clean Install (Batch A Final)

## Isolated baseline (c533da1)
- Dir: `D:\Project Work\fitness-backups\phase1_batchA_c533da1` (git archive of c533da1)
- `npm ci`: PASS (0 vulnerabilities)
- `npm ls --depth=0`: PASS (better-auth@1.7.31 present)
- `npm run typecheck`: PASS
- `npm run lint`: PASS
- `npm test`: PASS (0 fail)
- `npm audit --json`: 0 total (critical/high/moderate/low 0)
- `npm audit --omit=dev --json`: 0 total
- `$env:DATABASE_URL=''; npm run build`: PASS

## Final recovered clean install
- Dir: `D:\Project Work\fitness-backups\phase1_batchA_final_20261222` (working source copy, no node_modules/build outputs)
- `npm ci`: PASS (0 vulnerabilities)
- `npm run typecheck`: PASS
- `npm run lint`: PASS
- `node --test scripts/*.test.mjs`: 0 fail, 2 skipped (Windows symlink EPERM)
- `node --experimental-strip-types --test ...` (includes auth-api-compat): 83 pass, 0 fail
- `$env:DATABASE_URL=''; npm run build`: PASS
- `npm audit --json`: 0 total
- `npm audit --omit=dev --json`: 0 total

## Regressions (final clean copy)
- `node scripts/phase1-storage-regression.mjs`: 7/7 PASS
- `node scripts/phase1-browser-matrix.mjs`: 48/48 PASS
- `node scripts/phase1-multitab-regression.mjs`: 8/8 PASS (one transient navigation timeout on first run; rerun 8/8)
