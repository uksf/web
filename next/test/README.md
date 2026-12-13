# Render setup

Playwright is pinned to 1.58.2 and uses its bundled Chromium, device scale 1, en-GB locale, Europe/London timezone, and a fixed 2026-11-04 clock. Tests use reduced motion, disable CSS animation and transitions, and hide scrollbars. Each render is in a fresh browser context, at the board's preview width and height. Google Fonts CSS requests are fulfilled with the local font stylesheet and font files; the originals remain unchanged. Home's particle script draws the supplied particle positions once when reduced motion is enabled, without starting its animation loop. No dynamic-content masks are used.

Run `bun install`, `bunx playwright install chromium`, then `bun run test`. The Playwright server is managed by the runner.
