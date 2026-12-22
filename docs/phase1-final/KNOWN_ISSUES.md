# Known Issues (Phase 1 Final)

## P0
- None confirmed.

## P1
- better-auth 1.6.33 remains with critical/low advisories; 1.7.31 migration not completed (API/type mismatch in auth popup flow). Auth is disabled by default.

## P2
- cross-spawn (critical, transitive), seroval (moderate, transitive), semver (moderate, transitive) unresolved.
- npm audit not at zero.
- Offline regression script not re-executed twice end-to-end after hang fix in this pass.
- SW update changed-asset fault injection not fully end-to-end.

## P3
- 2 Windows symlink EPERM test skips.
- Performance/accessibility baselines not fully measured.
- app.tsx remains large.
