import { defineConfig } from '@playwright/test';

export default defineConfig({
    testDir: './test',
    workers: 2,
    use: { browserName: 'chromium', deviceScaleFactor: 1, locale: 'en-GB', timezoneId: 'Europe/London', reducedMotion: 'reduce', launchOptions: { args: ['--disable-gpu', '--disable-threaded-scrolling', '--disable-partial-raster', '--num-raster-threads=1'] }, baseURL: 'http://127.0.0.1:4319' },
    webServer: { command: 'bun run dev --port 4319 --strictPort', url: 'http://127.0.0.1:4319', reuseExistingServer: false },
});
