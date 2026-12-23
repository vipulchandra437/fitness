# Batch C Issue Register

| ID | Severity | Status | Issue | Fix |
|---|---|---|---|---|
| C-A11Y-001 | Serious | Fixed | Dialogs missing aria-modal/focus trap/Escape/focus restore | Added DialogModal/useDialogA11y and applied to 5 dialogs |
| C-A11Y-002 | Moderate | Fixed | Filter toggles missing aria-pressed | Added aria-pressed to Filter component |
| C-A11Y-003 | Moderate | Fixed | Chart lacked text alternative | Added role=img aria-label + sr-only summary |
| C-A11Y-004 | Moderate | Fixed | No visible keyboard focus style | Added :focus-visible outline in styles.css |
| C-A11Y-005 | Moderate | Fixed | No reduced-motion support | Added prefers-reduced-motion CSS |
| C-A11Y-006 | Minor | Fixed | Rest timer countdown announced continuously risk | aria-live off on countdown, polite milestone only |
| C-A11Y-007 | Minor | Fixed | Measurement delete button non-specific name | Added aria-label with date |
| C-A11Y-008 | Serious | NOT RUN | Real screen reader verification | Manual NVDA/VoiceOver required |
| C-A11Y-009 | Moderate | NOT RUN | Full axe-core automated scan | axe-core not added (dependency decision) |
