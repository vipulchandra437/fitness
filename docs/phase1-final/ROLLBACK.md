# Rollback (Phase 1 Final)

## Recovery snapshot
- `C:\Users\ranav\Project Work\fitness-backups\phase1_final_20261222_170012`
- Manifest: `SHA256SUMS.txt` (476 files, verified)

## Git rollback (no history rewrite)
- Review changes: `git diff --stat`
- Revert specific file: `git restore --source 4d5e1b0 -- <path>`
- Do not use `git reset --hard` or force push.

## Dependency rollback
Restore package.json/package-lock.json from snapshot or commit `4d5e1b0`, then:
```powershell
npm ci
npm run typecheck
npm test
$env:DATABASE_URL=''; npm run build
```
