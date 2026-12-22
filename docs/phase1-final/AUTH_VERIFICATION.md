# Auth Verification

- Auth is disabled by default (`VITE_AUTH_ENABLED` not "true" in normal mode).
- Better-auth 1.7.31 migration: NOT completed. Attempted upgrade broke `src/lib/auth/popup.server.ts` API/type (`signInWithOAuth2` unavailable in inferred 1.7.x API shape); reverted to 1.6.33.
- No real OAuth provider verification performed (no credentials, auth disabled).
- Simulated auth: not run.
- Live-provider verification: CONDITIONAL/BLOCKED until auth enabled and migration completed.
