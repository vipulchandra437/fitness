# Dependency Register (Phase 1.2.3)

Baseline before: 15 total (2 low, 9 moderate, 1 high, 3 critical). Prod: 7 (2 low, 2 moderate, 1 high, 2 critical).
After: 6 total (2 low, 2 moderate, 0 high, 2 critical). Prod: 5 (2 low, 2 moderate, 0 high, 1 critical).

| Package | Before | After | Severity | Direct | Prod/Dev | Resolution |
|---|---|---:|---|---|---|---|
| better-auth | 1.6.33 | 1.6.33 | critical/low | direct | prod | NOT UPDATED. Audit suggested 1.7.31 (major=false) but update broke `src/lib/auth/popup.server.ts` (`signInWithOAuth2` API/type mismatch). Reverted batch. |
| @better-auth/drizzle-adapter | transitive | transitive | low | no | prod | Blocked by better-auth. |
| @better-auth/kysely-adapter | transitive | transitive | low | no | prod | Blocked by better-auth. |
| zod | 4.6.5 | 4.6.7 | high | direct | prod | UPDATED (patch). Fixed memory exhaustion advisory. |
| vite | 8.3.4 | 8.3.7 | critical | direct | dev/build | UPDATED (patch). Fixed dev-server RCE advisory. |
| typescript-eslint | 8.71.1 | 8.77.0 | moderate | direct | dev | UPDATED (minor). Resolved TS-ESLint chain advisory. |
| @typescript-eslint/* chain | 8.71.1 | 8.77.0 | moderate | no | dev | Fixed by typescript-eslint update. |
| seroval | vulnerable | vulnerable | moderate | no | prod (transitive via TanStack) | NOT UPDATED. Transitive; requires compatible TanStack ecosystem update. |
| cross-spawn | vulnerable | vulnerable | critical | no | dev (transitive) | NOT UPDATED. Transitive; fix available but not applied by safe direct update. |
| semver | vulnerable | vulnerable | moderate | no | dev (transitive) | NOT UPDATED. Transitive. |

## Snapshot
- `snapshots/phase1_2_3_prechange_20261222_120317/` (462 files, SHA256 manifest verified, 0 bad).
