import { defineConfig } from '@playwright/test';

export default defineConfig({
    testDir: './test',
    workers: 2,
    use: { browserName: 'chromium', launchOptions: { args: ['--deterministic-mode', '--run-all-compositor-stages-before-draw', '--disable-partial-raster', '--disable-checker-imaging', '--disable-threaded-animation', '--disable-lcd-text', '--force-color-profile=srgb', '--disable-skia-runtime-opts'] }, deviceScaleFactor: 1, locale: 'en-GB', timezoneId: 'Europe/London', reducedMotion: 'reduce', baseURL: 'http://127.0.0.1:4319' },
    webServer: { command: 'bun run dev --port 4319 --strictPort', url: 'http://127.0.0.1:4319', reuseExistingServer: false },
});
