# Known Issues (Phase 1 Final)

## P0
- None confirmed.

## P1
- None confirmed.

## P2
- (resolved) SW update fault injection covered by Batch B; install now fails on precache error to preserve last usable cache.
- Accessibility baseline not completed (G19).
- Performance baseline not completed (G20).
- Physical mobile device verification not run (G25).
- Live OAuth provider/broker verification not run (G26; auth disabled by default).

## P3
- 2 Windows symlink EPERM test skips (capability-dependent).
- Transient MULTITAB-004 navigation timeout observed once in Batch A; not reproduced in Batch B (3/3 runs pass).
- app.tsx remains large.

Resolved in Batch A: better-auth/cross-spawn/semver/seroval audit findings; manifest/lock/auth API mismatch regression.
