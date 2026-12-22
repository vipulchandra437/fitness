# Batch B - Offline Root Cause

## Symptom
`scripts/phase1-offline-regression.mjs` could hang after completion/failure.

## Root causes (evidence-based)
1. **No top-level finally cleanup**: browser/context/server were not guaranteed to close on exceptions; Node process could remain alive with open Playwright handles.
2. **Server stdout/stderr piped but never consumed**: `stdio:["ignore","pipe","pipe"]` could block if buffers filled.
3. **stopServer did not await child exit**: on Windows it spawned `taskkill` but did not wait for process exit; server could remain orphaned.
4. **startServer returned child even on timeout**: readiness timeout did not throw/stop; later flow could continue against bad state.
5. **No explicit failure evidence path before exit**: failures could exit without a guaranteed final JSON write.
6. **Forced exit was previously removed** (good) but without robust cleanup that exposed hang risk.

## Fix
- `stdio:"ignore"` for preview server.
- startServer throws on early exit/timeout and stops child.
- stopServer awaits taskkill/exit with bounded wait.
- `try/finally` closes contexts/browser/server and writes evidence JSON in finally.
- `process.exitCode` used (no unconditional `process.exit(0)`).
- Added explicit server-down confirmation (`OFFLINE-M2-SERVER-DOWN`).
