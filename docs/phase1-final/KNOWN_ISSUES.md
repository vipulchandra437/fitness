# Known Issues (Phase 1 Final)

## P0
- None confirmed.

## P1
- None confirmed.

## P2
- (resolved) SW update fault injection covered by Batch B; install now fails on precache error to preserve last usable cache.
- (partially resolved) Accessibility baseline started (Batch C): modal focus trap/Escape/aria-modal, filter aria-pressed, chart text alternative, focus-visible, reduced-motion, delete-label fixes landed; 24/24 automated a11y scenarios pass. Still NOT RUN: real screen-reader (NVDA/VoiceOver/TalkBack), axe-core scan, full manual keyboard walkthrough, physical/mobile manual a11y verification. G19 not closed.
- Performance baseline not completed (G20).
- Physical mobile device verification not run (G25).
- Live OAuth provider/broker verification not run (G26; auth disabled by default).

## P3
- 2 Windows symlink EPERM test skips (capability-dependent).
- Transient MULTITAB-004 navigation timeout observed once in Batch A; not reproduced in Batch B (3/3 runs pass).
- app.tsx remains large.
- SW CACHE_URLS message handler added during Batch C (small hardening); no dedicated regression beyond existing offline/worker tests.

Resolved in Batch A: better-auth/cross-spawn/semver/seroval audit findings; manifest/lock/auth API mismatch regression.
