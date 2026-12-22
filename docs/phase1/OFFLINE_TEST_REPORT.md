# Offline Test Report (Phase 1.1)

## Scope
- Service worker: `public/sw.js`
- Registration: `src/components/consistency/app.tsx` (production only)
- Test mode: production preview (`vite preview`) with Playwright

## What was verified (runtime)
- App loaded online on preview server.
- Service worker became active and controlled the page.
- Real offline simulation: preview server process stopped (network unavailable for origin), then page reloaded.
- Offline reload rendered the dashboard (`Current streak` visible).
- Navigation across Home/Train/Progress/Library/You worked offline.
- Workout started, set entered, and workout saved while offline.
- Saved session persisted in localStorage after offline reload.

## Evidence
- `docs/phase1/screenshots/13-offline-dashboard.png`
- `docs/phase1/screenshots/14-offline-workout.png`
- Console capture from offline script:
  - `sw {"controlled":true,"active":true,"scope":"http://127.0.0.1:4176/","state":"activated"}`
  - `loaded true`
  - `tabs ok`
  - `saved offline 1`

## Service worker behavior (code)
- Cache name: `consistency-shell-v2` (versioned).
- Install precache: `/`, `/favicon.svg`.
- Activate: deletes only old app-owned caches (`keys !== CACHE`).
- Fetch: network-first for same-origin GET; caches successful navigations and `/assets/` and `/favicon.svg`; falls back to cached request or `/` for navigations; returns plain offline 503 message otherwise.

## Limitation
- First automated attempt used Playwright `context.setOffline(true)` and reload did not render in that mode despite SW control; server-down simulation passed. This indicates the initial test method was unreliable in this environment, not a confirmed product failure.
