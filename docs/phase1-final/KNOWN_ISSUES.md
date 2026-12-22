# Known Issues (Phase 1 Final)

## P0
- None confirmed.

## P1
- None confirmed.

## P2
- OFFLINE-009/012 not fully fault-injected end-to-end (SW update with changed assets / missing-cached-asset recovery). Core offline reload/save/persist verified.
- Performance baseline not measured with 100/500/1000 synthetic sessions in this pass.
- Accessibility baseline not fully audited (no automated axe/real screen-reader pass).
- Clean isolated `npm ci` verification copy not executed in this pass.
- `app.tsx` remains large (maintainability debt).

## P3
- 2 Windows symlink EPERM capability skips in JS tests.
- Browser background timer notifications not guaranteed.
- Physical mobile device verification not performed.
- Live OAuth provider verification not performed (auth currently disabled by product setting; API migration compile-checked).
