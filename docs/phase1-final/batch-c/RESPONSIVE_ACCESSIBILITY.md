# Responsive Accessibility

Automated viewport checks (Playwright, no horizontal overflow <=2px diff):
- 320x568: PASS (diff 0) screenshot: evidence/screenshots/overflow-320.png
- 390x844: PASS (diff 0)
- 768x1024: PASS (diff 0)
- 640x800 @2x (zoomed/large text proxy): PASS (diff 0) screenshot: evidence/screenshots/zoom-200.png

Also covered by existing browser matrix (17 workflows x 360/390/768/1366 = 48/48 pass).

Not manually verified: 360px physical device, 412px physical device, real 200% browser zoom on desktop/mobile, 1366px manual readability pass.
No clipped controls observed in automated runs.
