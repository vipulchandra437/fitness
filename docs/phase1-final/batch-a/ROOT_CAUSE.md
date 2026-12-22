# Batch A Root Cause

## Discrepancy
- `c533da1` (HEAD~1) contained: `better-auth@^1.7.31` (lock 1.7.31), `cross-spawn@7.1.2`, `semver@6.3.2`, `seroval@1.9.5`, and auth code using `authClient.signIn.social` / `auth.api.signInSocial`.
- `4b258e0` (HEAD) regressed manifests/lock to `better-auth@^1.6.33` and older transitive versions (`cross-spawn@7.0.6`, `semver@6.3.1`, `seroval@1.6.9` in installed tree), while keeping 1.7.x-style auth source unchanged.
- Local working tree before Batch A matched HEAD plus local uncommitted edits from the failed Phase 1 final attempt; `node_modules` had better-auth 1.6.33 installed.

## Evidence
- `git show c533da1:package.json` -> better-auth ^1.7.31
- `git show HEAD:package.json` -> better-auth ^1.6.33
- `git diff --name-only c533da1 HEAD -- package.json package-lock.json src/lib/auth/client.ts src/lib/auth/popup.server.ts` -> only package.json, package-lock.json changed (auth source unchanged)
- `npm ls better-auth cross-spawn semver seroval` (before fix) -> better-auth@1.6.33, cross-spawn@7.0.6, semver@6.3.1, seroval@1.6.9
- `npm audit` (before fix) -> 6 total / 5 prod (from prior evidence and reproduced by manifests)

## Root cause
Commit 4b258e0 regressed dependency manifests/lockfile from the known-good c533da1 state after a failed local 1.7.31 migration attempt was reverted in manifests but not reconciled with the already-migrated auth source. This created a manifest/lock/code mismatch (1.7.x API code + 1.6.33 package) and reintroduced resolved vulnerabilities.

## Not the cause
- No auth source regression in c533da1->HEAD (auth files identical).
- No evidence of Better Auth 1.7.31 API incompatibility in c533da1 baseline; isolated c533da1 `npm ci`, typecheck, lint, tests, build, and audit all passed.
- The earlier "TS2339 signInWithOAuth2" error came from a mismatched manual migration attempt, not from the committed c533da1 state.
