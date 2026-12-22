# Auth Compatibility

## Installed/verified API (better-auth 1.7.31)
- Client: `authClient.signIn.social({ provider, callbackURL, errorCallbackURL })` (used by `src/lib/auth/client.ts`).
- Server: `auth.api.signInSocial({ body: { provider, callbackURL, errorCallbackURL, disableRedirect }, headers })` (used by `src/lib/auth/popup.server.ts`).
- Generic OAuth provider registration: `genericOAuth({ config: [...] })` in `src/lib/auth/server.ts` with explicit `authorizationUrl/tokenUrl/userInfoUrl` (no discovery hop).
- Provider IDs: from `GROK_PROVIDERS` (`grok` by default; `google`/`x` when configured).

## Functional verification (synthetic, no real providers/credentials)
Added `src/lib/auth/auth-api-compat.test.ts` (runs in TS test suite):
- confirms `auth.api.signInSocial` exists on a real better-auth 1.7.31 instance with genericOAuth plugin.
- confirms synthetic provider initiation returns redirect URL to configured authorization endpoint (`disableRedirect:true`, no network to real provider).
- confirms unknown provider is rejected.

## Not verified (requires future live/manual verification)
- Real Grok/Google/X OAuth end-to-end callback with real credentials.
- Live popup token handoff in deployed/preview environments with real broker.
- Real cookie/bearer behavior against production auth broker.

## Auth-disabled/default safety
- Auth remains disabled by default (`VITE_AUTH_ENABLED` not "true"); no auth flows enabled by this batch.
- No real credentials used. No real OAuth providers contacted.
