# Batch B - Process Cleanup

## Implementation
- `scripts/phase1-offline-regression.mjs` rewritten for deterministic cleanup:
  - preview server spawned with `stdio:"ignore"`.
  - readiness loop fails fast on early server exit/timeout.
  - `stopServer()` uses `taskkill /T /F` on Windows and waits for child exit (bounded).
  - browser/context closed in `finally`.
  - evidence JSON written in `finally` before exit code is set.
  - uses `process.exitCode` (no unconditional `process.exit(0)`).

## Failure behavior verification (isolated)
- Isolated copy: `D:\Project Work\fitness-backups\phase1_batchB_faildemo\scripts\phase1-offline-regression.mjs` (broken server command / fast timeout).
- Command: `node scripts/_tmp-fail-offline.mjs` (run from project root; temp script removed after).
- Result: `[FAIL] OFFLINE-HARNESS :: preview server exited early (1)`; SUMMARY total=1 pass=0 fail=1; **exit code = 1**.
- Evidence: `docs/phase1-final/batch-b/evidence/offline-faildemo-results.json`.

## Orphan process check
- No orphan test-owned preview/browser processes observed after scripted runs; script closes browser and kills server tree on Windows.
