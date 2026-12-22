# Dependency Comparison

| Item | c533da1 (known good) | HEAD/working before fix | Final recovered |
|---|---|---|---|
| better-auth (package.json) | ^1.7.31 | ^1.6.33 | ^1.7.31 |
| better-auth (lock) | 1.7.31 | 1.6.33 | 1.7.31 |
| better-auth (installed) | 1.7.31 (isolated) | 1.6.33 | 1.7.31 |
| cross-spawn (lock/installed) | 7.1.2 | 7.0.6 | 7.1.2 |
| semver (lock/installed) | 6.3.2 | 6.3.1 | 6.3.2 |
| seroval (lock/installed) | 1.9.5 | 1.6.9 | 1.9.5 |
| auth client API | `authClient.signIn.social` | same (mismatched with 1.6.33 manifest) | `authClient.signIn.social` |
| auth popup server API | `auth.api.signInSocial` | same (mismatched with 1.6.33 manifest) | `auth.api.signInSocial` |
| npm audit (all) | 0 | 6 | 0 |
| npm audit (prod) | 0 | 5 | 0 |

## Files changed c533da1 -> HEAD
- `package.json` (regressed)
- `package-lock.json` (regressed)
- `scripts/phase1-offline-regression.mjs` (kept)
- docs/phase1-final/* and screenshot fixtures (unrelated to dep/auth runtime)
