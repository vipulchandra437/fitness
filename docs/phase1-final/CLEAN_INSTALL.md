# Clean Install (Windows)

- Isolated copy: `D:\Project Work\fitness-backups\phase1_ci_20261222_174459`
- Command: `npm ci` (PASS)
- `npm run typecheck`: PASS
- `npm run lint`: PASS
- `npm test`: PASS (TS tail shown; JS+TS suite executed by npm test script)
- `$env:DATABASE_URL=''; npm run build`: PASS (migrate skipped)

Not run in isolated copy: dev server/preview smoke, browser regressions (run in main workspace).
