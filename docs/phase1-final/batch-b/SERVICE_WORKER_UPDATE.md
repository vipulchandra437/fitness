# Batch B - Service Worker Update

## Script
- `scripts/phase1-worker-update.mjs` (browser-based, Playwright, isolated temp fixtures, uses actual `public/sw.js`).

## OFFLINE-009 Application update
- Version A served; SW installed/activated; app cache populated; synthetic session/draft/measurement/settings seeded.
- Version B changed SW cache (`consistency-shell-v3` -> v4), changed JS/CSS filenames (`app-vA.*` -> `app-vB.*`), changed index references.
- Result: PASS.
  - controlled + v4 active, v3 removed.
  - vB assets loaded (`window.__ASSET__=app-vB.js`, HTML references vB).
  - data integrity preserved (session/draft/measurement/settings identical).
  - offline reopen after update rendered.

## OFFLINE-011 Unrelated cache preservation
- Unrelated cache `unrelated-test-cache` with `/__unrelated__=keep-me` created before update.
- After activation/update cleanup, unrelated cache entry remained. PASS.

## OFFLINE-012 Missing cached asset
- Missing asset request while offline returned controlled 503 fallback (`Offline...`) (no silent crash). PASS.
- After connectivity/server restore, normal fetch recovered (200). PASS.
- No data loss (original context data intact). PASS.

## Evidence
- `docs/phase1-final/batch-b/evidence/worker-update-results.json`
- `docs/phase1-final/batch-b/evidence/screenshots-worker-update/`
