# Screen Reader Verification

## Automated/accessibility-tree checks (PASS)
- Primary nav landmark/name (A11Y-001).
- Nav items named with aria-current (A11Y-002).
- Dialogs have role=dialog aria-modal (A11Y-007/009/010).
- Inputs labeled (set weight/reps/type, search, body weight/fat, weekly goal/rest, import) (A11Y-006/011/014/016/017).
- Validation/status uses role=alert/status (A11Y-012, existing toast/storage notice).
- Chart has role=img + text summary (A11Y-015).
- Rest timer countdown aria-live off (A11Y-009).

## Manual real screen reader
- NVDA: NOT RUN.
- VoiceOver: NOT RUN.
- TalkBack: NOT RUN.

Verdict: automated accessibility-tree checks pass; real screen-reader verification outstanding.
