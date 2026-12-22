# Storage Recovery (Phase 1.2 / 1.2.1)

## Implemented
- `src/lib/consistency/storage.ts`: safe localStorage probe/wrapper, storage status, corrupt JSON detection, disabled-write guard after corrupt read, raw recovery capture.
- `src/lib/consistency/store.ts`: `storageMode`/`storageError`/`rawPersistedCorrupt`, SSR-safe init, hydration safety net, cross-tab `storage` event merge (sessions by id, preserves local draft).
- `src/components/consistency/app.tsx`: storage notice banner (retry/export/reset), mount fallback for denied/corrupt storage, finish-flow preserves draft on durable-save failure/memory-only mode.

## Fault-injection browser tests (`scripts/phase1-storage-regression.mjs`)
| Test | Result | Detail |
|---|---|---|
| STORAGE-A denied localStorage | PASS | Notice shown, app rendered, navigation usable. |
| STORAGE-B quota exhaustion | PASS | Notice shown, draft preserved, history preserved. |
| STORAGE-C corrupted JSON | PASS | No stuck loading; notice + reset shown; raw not auto-overwritten. |
| STORAGE-D old schema | PASS | Loaded and preserved existing session. |
| STORAGE-E import failure | PASS | Original data preserved. |
| STORAGE-F retry after failure | PASS | Saved once after recovery. |
| STORAGE-G two tabs | PASS | Second tab saw saved session; merge prevents stale duplicate overwrite. |

## Limitations
- STORAGE-G test verifies visibility after reload/merge; deeper same-moment conflict UI is minimal (merge policy, no modal).
- Full quota/denied/corrupt fault injection beyond these scenarios not exhaustively simulated.
