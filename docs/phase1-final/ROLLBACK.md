# Rollback

- Snapshot: `D:\Project Work\fitness-backups\phase1_final_20261222_174459`
- SHA256: `D:\Project Work\fitness-backups\phase1_final_20261222_174459\SHA256SUMS.txt` (476 files, verified)

## Restore working tree (manual)
1. Copy files from snapshot back to `D:\Project Work\my fitness app` (exclude .git unless intended).
2. Run `npm ci` (or `npm install`).
3. Verify with `npm run typecheck; npm test; $env:DATABASE_URL=''; npm run build`.

Do not use `git reset --hard` / force push.
