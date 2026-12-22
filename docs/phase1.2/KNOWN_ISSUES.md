# Phase 1.2 Known Issues

## P0 Critical
- None confirmed.

## P1 High
- better-auth remains on 1.6.33 (critical/low advisories). 1.7.31 fix attempted but broke `src/lib/auth/popup.server.ts` API; reverted.

## P2 Medium
- Remaining npm audit: 6 total (2 low, 2 moderate, 0 high, 2 critical). Prod: 5 (2 low, 2 moderate, 0 high, 1 critical).
- seroval (moderate, transitive TanStack), cross-spawn (critical, transitive), semver (moderate, transitive) unresolved.
- `app.tsx` remains large.

## P3 Low
- Windows symlink capability skips (2).
- Performance/accessibility baseline not measured.
- OFFLINE-009/011/012 not fully fault-injected end-to-end.
