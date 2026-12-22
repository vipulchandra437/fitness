# Known Issues (Phase 1 Final)

## P0
- None confirmed.

## P1
- None confirmed.

## P2
- SW changed-asset update fault injection not fully end-to-end (G15).
- Accessibility baseline not completed (G19).
- Performance baseline not completed (G20).
- Physical mobile device verification not run (G25).
- Live OAuth provider/broker verification not run (G26; auth disabled by default).

## P3
- 2 Windows symlink EPERM test skips (capability-dependent).
- First multitab run in final clean copy had transient navigation timeout; rerun passed 8/8.
- app.tsx remains large.

Resolved in Batch A: better-auth/cross-spawn/semver/seroval audit findings; manifest/lock/auth API mismatch regression.
