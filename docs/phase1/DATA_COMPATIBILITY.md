# Phase 1 Data Compatibility

## Storage
- Zustand persist key remains `consistency.v1`.
- Existing persisted fields remain: `sessions`, `measurements`, `plan`, `settings`, `seenBadges`.
- Added persisted field: `draft` (nullable). Older state without `draft` loads normally.

## Session data
- Sessions remain stored as ISO timestamps (`date`).
- Calendar/streak/week logic now interprets timestamps as local calendar days (fixes UTC slicing). Stored timestamps are not rewritten.
- Completed workout sessions still use the same shape (`id/date/kind/title/exercises/sets`).
- Session IDs are now de-duplicated on add/import to prevent accidental double-save.

## Units
- Canonical stored workout/measurement weight remains kilograms.
- Draft entries store user-entered display values plus `draft.unit` to avoid corruption when preferences change.
- Suggestions are converted at the UI boundary.

## Backup/restore
- Export now writes versioned JSON: `{ version: 1, exportedAt, data: { ... } }`.
- Import accepts legacy unversioned backups with the original top-level shape (`sessions`, `measurements`, `plan`, `settings`, `seenBadges`).
- Import validates schema, ids, exercise ids, numeric/date sanity, and duplicate IDs before replacing state.
- Invalid import does not replace existing state.
- Import requires explicit confirmation and warns when an unfinished draft will be cleared.

## CSV
- CSV export keeps stable columns and uses local day keys (`YYYY-MM-DD`).
- CSV escapes quotes/commas/newlines.
- Weight columns remain documented/exported as kg.

## Migration note
- Existing historical records are preserved; no destructive migration was performed.
- Because date grouping now uses local calendar days, some records previously grouped by UTC day may appear under the corrected local day.
