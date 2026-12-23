# Batch C Accessibility Audit

## Target
WCAG 2.2 AA baseline (automated + code inspection). No real screen-reader (NVDA/VoiceOver) run.

## Baseline findings (code inspection)
- Modals lacked aria-modal/focus trap/Escape/focus restore (unfinished workout, rest timer, swap, exercise detail, badge).
- Filter toggle buttons lacked aria-pressed.
- Chart had no text alternative.
- No explicit :focus-visible style.
- No prefers-reduced-motion handling.
- Rest timer countdown could be noisy to AT.
- Measurement delete button lacked specific accessible name.

## Automated baseline
- axe-core not installed (no dependency added). Accessibility verified via Playwright behavior/ARIA/contrast/reduced-motion checks in scripts/phase1-accessibility-regression.mjs.
