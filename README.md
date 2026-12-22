# Consistency

Consistency is a mobile-first workout tracking PWA. Data is stored locally in the browser (Zustand persist / localStorage) and works without an account.

## Tech stack
- React 19 + TypeScript
- TanStack Start / Router
- Vite 8
- Tailwind CSS 4
- Zustand (persist)
- Recharts
- Lucide React
- Zod
- Service worker (`public/sw.js`)

## Install (Windows PowerShell)
```powershell
npm ci
```

## Run
```powershell
npm run dev
```
App serves on `http://127.0.0.1:8080/`.

## Verify
```powershell
npm run typecheck
npm test
npm run lint
$env:DATABASE_URL=''; npm run build
```
`db:migrate` skips when `DATABASE_URL` is not set (safe local production-build verification).

## Core behavior
- **Workout draft persistence:** unfinished workouts are saved locally (including sets, unit, and rest timer end time) and can be resumed after navigation/refresh. Discard requires confirmation.
- **Validation:** finishing a workout requires at least one valid working set; invalid/negative/non-integer reps are rejected; warm-up-only sessions do not count as completed workouts.
- **Units:** weights are stored canonically in kg; kg/lb conversion happens at input/display boundaries.
- **Dates:** streaks/weeks/heatmap use local calendar days (Monday week start).
- **Backup/restore:** JSON export is versioned (`version: 1`) and includes sessions, measurements, plan, settings, and badges. Import validates structure/data before replacing existing data and asks for confirmation. Legacy unversioned backups exported by the app are accepted after validation.
- **CSV export:** exports workout/measurement rows; weights are in kg.

## Offline
The service worker caches the app shell/assets after the first successful online visit. Offline behavior should be verified in a production/preview browser session; browser-specific storage quotas and private mode limits still apply.

## Known limitations
- No account/cloud sync.
- Rest timer recovers when the app is reopened; background alarm/notification is not guaranteed by browsers.
- See `docs/phase1/KNOWN_ISSUES.md` and `docs/phase1/PHASE1_COMPLETION_REPORT.md`.
