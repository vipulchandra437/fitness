# Dependency Rollback (Phase 1.2.3)

## Snapshot
- Path: `snapshots/phase1_2_3_prechange_20261222_120317/`
- Manifest: `snapshots/phase1_2_3_prechange_20261222_120317/SHA256SUMS.txt` (462 files verified)

## Rollback steps (PowerShell)
```powershell
$ts='20261222_120317'
$snap="snapshots/phase1_2_3_prechange_$ts"
Copy-Item "$snap/package.json" package.json -Force
Copy-Item "$snap/package-lock.json" package-lock.json -Force
npm ci
npm run typecheck
npm test
$env:DATABASE_URL=''; npm run build
```

## Batch-level rollback used during phase
- better-auth 1.7.31 attempt reverted by restoring snapshot package.json/lock then reapplying zod@4.6.7, vite@8.3.7, typescript-eslint@8.77.0.
