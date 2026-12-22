# Batch B - Interrupted Update / Multi-tab

## Interrupted update protection
- Defect confirmed: SW install used `Promise.allSettled` for precache, allowing install/activate to proceed even when precache failed; activate then deleted old `consistency-shell-*` caches (risk of losing last usable cache).
- Smallest fix (applied): `public/sw.js` install now uses `Promise.all(PRECACHE.map((url) => cache.add(url)))` so precache failure fails install and preserves the previous active SW/cache.
- Verified case: bad update (v5) with missing precache (`/__missing_precache__.js`) while v4 active.
  - Result: v4 cache preserved, app still works, install did not activate v5. PASS (`OFFLINE-INTERRUPTED-PRECACHE`).
  - Orphan v5 cache may exist (harmless) because cache was opened before add failure; old usable cache was not removed.

## Existing tab open / multiple tabs / version skew
- Two tabs open during good update to v5: both reloaded to v5 assets, v4 removed after successful activation, data preserved. PASS (`OFFLINE-MULTITAB-UPDATE`).

## Not fully simulated
- Real mid-download network drop at TCP level (simulated via missing precache / failed fetch). 
- Offline reopening immediately after activation was covered in OFFLINE-009-E.
