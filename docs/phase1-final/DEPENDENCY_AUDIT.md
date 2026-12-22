# Dependency Audit (Phase 1 Final)

## Before (from Phase 1.2.3 baseline)
- All: 15 (2 low, 9 moderate, 1 high, 3 critical)
- Prod: 7 (2 low, 2 moderate, 1 high, 2 critical)

## Actions
- Updated `better-auth` 1.6.33 -> 1.7.31 (fixed critical/low better-auth advisories).
- Migrated auth API usage for better-auth 1.7.x:
  - `src/lib/auth/client.ts`: removed `genericOAuthClient` plugin; `authClient.signIn.oauth2({providerId,...})` -> `authClient.signIn.social({provider: providerId,...})`
  - `src/lib/auth/popup.server.ts`: `auth.api.signInWithOAuth2({body:{providerId,...}})` -> `auth.api.signInSocial({body:{provider: providerId,...}})`
- Updated `zod` 4.6.5 -> 4.6.7 (high vuln fix).
- Updated `vite` 8.3.4 -> 8.3.7 (critical vuln fix).
- Updated `typescript-eslint` 8.71.1 -> 8.77.0.
- Ran `npm audit fix` (non-force) to apply compatible transitive fixes (cross-spawn/semver/seroval and lockfile fixes).

## After (verified)
- All: 0 (0 low, 0 moderate, 0 high, 0 critical)
- Prod: 0 (0 low, 0 moderate, 0 high, 0 critical)
- Evidence: `docs/phase1-final/evidence/npm-audit-final.json`, `docs/phase1-final/evidence/npm-audit-prod-final.json`

## Notes
- No `npm audit fix --force` used.
- No secrets exposed.
