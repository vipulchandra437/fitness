# Accessibility Report

Status: **PARTIAL (Batch C, 2026-12-23)**.

## Completed (automated/code)
- Dialogs hardened: `aria-modal="true"`, focus trap, Escape close, focus restore (`useDialogA11y`) for unfinished workout, rest timer, swap, exercise detail, badge modal.
- Filter toggles expose `aria-pressed`.
- Body trend chart has `role="img"` label + sr-only summary.
- Visible keyboard focus: `:focus-visible` 2px primary outline.
- Reduced motion: `prefers-reduced-motion: reduce` disables animations/transitions.
- Rest timer countdown uses `aria-live="off"` (no per-second spam); polite milestone only.
- Measurement delete button has specific aria-label.
- Automated regression: `scripts/phase1-accessibility-regression.mjs` 24/24 PASS (nav landmark/current, keyboard activation, dialog modal/focus/escape, labels, alert, chart alt, reduced motion, 320/390/768/zoom proxy no-overflow, contrast tokens).

## Not completed / not run
- axe-core automated scan (no dependency added).
- Real screen-reader verification (NVDA/VoiceOver/TalkBack).
- Full manual keyboard walkthrough across every control/screen.
- Physical mobile/manual 200% zoom/reflow verification.

## Verdict
Not WCAG 2.2 AA compliant claim. Baseline improved; manual evidence still required for G19 closure.
Evidence: `docs/phase1-final/batch-c/`
