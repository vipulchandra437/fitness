# Dependency Audit (Phase 1 Final)

## Before (reference)
- All: 15 (2 low, 9 moderate, 1 high, 3 critical)
- Prod: 7 (2 low, 2 moderate, 1 high, 2 critical)

## After (current)
- All: 6 (2 low, 2 moderate, 0 high, 2 critical)
- Prod: 5 (2 low, 2 moderate, 0 high, 1 critical)

## Remaining
| Package | Severity | Direct | Chain | Note |
|---|---|---|---|---|
| better-auth | critical | yes | direct | 1.7.31 fix attempted; broke auth popup API typing/runtime contract; reverted to 1.6.33 |
| @better-auth/drizzle-adapter | low | no | better-auth | blocked by better-auth |
| @better-auth/kysely-adapter | low | no | better-auth | blocked by better-auth |
| cross-spawn | critical | no | transitive | not safely remediated in this pass |
| seroval | moderate | no | transitive (TanStack) | framework-coupled |
| semver | moderate | no | transitive | not remediated |

## Evidence
- docs/phase1-final/evidence/npm-audit-final.json
- docs/phase1-final/evidence/npm-audit-prod-final.json
