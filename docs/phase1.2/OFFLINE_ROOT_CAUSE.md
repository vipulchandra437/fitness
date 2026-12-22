# Offline Root Cause (BROWSER-012)

## Original failure
`scripts/phase1-browser-regression.mjs` BROWSER-012 failed with `offline reload did not render app` (service worker was ready/active but page reload under offline did not show app).

## Confirmed root cause
Test/setup issue (not a confirmed product data-loss defect):
- The test set offline after first load but did not ensure the page was controlled by the service worker before the offline reload.
- First load after SW registration can be uncontrolled; SW caches assets on fetch only when it controls/intercepts requests.
- The test also toggled offline/network in a brittle order.

Service worker code (`public/sw.js`) already precaches `/` and `/favicon.svg`, caches navigations and static assets, and falls back to cached navigation/`/` on offline.

## Corrections
- Updated BROWSER-012 in `scripts/phase1-browser-regression.mjs` and matrix/offline scripts to: wait for `serviceWorker.ready`, wait for controller (or controllerchange), reload once while online (so controlled page/assets are cached), then go offline and reload.
- Kept offline assertions strict (rendered app, workout saved offline, persisted after reload).

## Result
- BROWSER-012 passes on all 4 viewports in `scripts/phase1-browser-matrix.mjs` (48/48 total).
- Offline regression covers browser-offline and server-down methods (see `offline-results.json`).
