# Batch B - Offline Verification

## Method 1: Browser network offline (Playwright context offline)
- Production preview started on localhost (127.0.0.1:4182).
- Service worker ready + controlled confirmed.
- Controlled online reload performed.
- Browser network set offline; reload rendered.
- All 5 tabs navigated.
- Workout created/edited/saved offline.
- Saved values persisted after offline reload.

## Method 2: Actual server unavailable
- Production preview started; SW controlled; cache warmed.
- Test-owned preview server stopped.
- Server unavailability confirmed (`fetch` failed) — `OFFLINE-M2-SERVER-DOWN PASS`.
- App reloaded while server down.
- All 5 tabs navigated.
- Workout created/completed/saved while server down.
- Saved values persisted after reload while server still down.

## Consecutive runs
- Run 1: 9/9 PASS (`docs/phase1-final/batch-b/evidence/offline-run1.json`, screenshots run1-method1/2).
- Run 2: 9/9 PASS (`docs/phase1-final/batch-b/evidence/offline-run2.json`, screenshots run2-method1/2).

## Notes
- No historical-only evidence reused; both runs executed in this batch.
- Recovery after server restart checked by script lifecycle (server restarted per method) and no duplicate sessions observed in method 2 (single saved session count = 1).
