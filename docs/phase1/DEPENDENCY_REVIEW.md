# Dependency Review (Phase 1.1)

## Commands
- `npm audit --json`
- `npm audit --omit=dev --json`
- `npm outdated`

## Audit summary (all dependencies)
- Total: 15 vulnerabilities (2 low, 9 moderate, 1 high, 3 critical)
- Dependencies: prod 304, dev 113, optional 56, peer 5, total 472

## Audit summary (production only / omit dev)
- Total: 7 vulnerabilities (2 low, 2 moderate, 1 high, 2 critical)
- Same dependency counts reported by npm.

## Notable findings (from npm audit JSON)
- `better-auth` / `@better-auth/*` advisories (low/moderate range depending path) including rate-limit / DoS-class issues in transitive adapter paths. Fix reported by npm as `better-auth@1.7.31` (semver-major relative to installed 1.6.x line).
- `nitro` / `h3` / `srvx` / `undici` / `node-forge` transitive chain (high/critical/moderate) largely through framework/server stack. Fixes generally require framework upgrades.
- `lodash` moderate prototype pollution advisory (transitive) with fix available in affected chain.
- `picomatch`/`yaml` moderate ReDoS advisories (transitive/dev-chain).

## Direct vs transitive (high level)
- Direct deps with vulnerable transitive paths: `better-auth`, `nitro`, TanStack Start/Router ecosystem (via nitro/h3 chain), dev tooling (`eslint`/`typescript-eslint` chain) for dev-only findings.
- Most critical/high findings are transitive and tied to framework/server/tooling upgrades, not app code.

## Actions taken
- No dependency upgrades applied in Phase 1.1.
- No `npm audit fix --force`.
- Reason: fixes require semver-major or framework-coupled upgrades (`better-auth 1.7.x`, nitro/tanstack stack moves) with regression risk; Phase 1.1 scope is stabilization/verification.

## Recommended maintenance (post-Phase 1, controlled)
1. Upgrade TanStack Start/Router/Nitro/Vite as a compatible set in a dedicated branch; rerun typecheck/tests/build/browser/offline.
2. Evaluate `better-auth` 1.7.x migration separately (auth APIs may change).
3. Apply safe minor/patch dev-tooling updates (`playwright`, `prettier`, `typescript-eslint`, `tailwindcss`) with full regression run.
4. Re-run `npm audit --omit=dev` after framework upgrades and document residuals.

## Result
- Dependency risk documented; no unsafe upgrades performed.
