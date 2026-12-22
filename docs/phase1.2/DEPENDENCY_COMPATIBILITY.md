# Dependency Compatibility (Phase 1.2.3)

## Verified compatible
- zod 4.6.7: typecheck/tests/build pass; no app API change.
- vite 8.3.7: dev/build tool patch; build/typecheck pass.
- typescript-eslint 8.77.0: lint passes.

## Incompatible / blocked
- better-auth 1.7.31: breaks `src/lib/auth/popup.server.ts` (`auth.api.signInWithOAuth2` not present in 1.7.x API typings). App still account-free/local-first; auth scaffold exists but not product feature. Requires migration.

## Environment
- Node: see `docs/phase1.2/dependencies/before/node-version.txt`
- npm: see `docs/phase1.2/dependencies/before/npm-version.txt`
