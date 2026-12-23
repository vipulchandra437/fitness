# Keyboard Verification

- Tab/Shift+Tab: verified in automated a11y script (focus moves to nav controls). PASS.
- Enter activation on nav: PASS (A11Y-004).
- Dialog focus trap: PASS for exercise detail, rest timer, swap (A11Y-007/009/010).
- Escape closes dialogs safely: PASS (no data discard). Unfinished-workout dialog not triggerable via normal UI path (logger shown when draft exists) but component has Escape->resume.
- Visible focus indicator: PASS (2px primary outline, A11Y-018).
- No keyboard trap observed in tested flows. PASS.

Manual full keyboard walkthrough (all controls, all screens): NOT RUN.
