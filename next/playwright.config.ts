import { defineConfig } from '@playwright/test';
import { origin, port } from './test/origin';

export default defineConfig({
    testDir: './test',
    testIgnore: ['e2e/**'],
    workers: 2,
    expect: { timeout: 15_000 },
    use: { browserName: 'chromium', deviceScaleFactor: 1, locale: 'en-GB', timezoneId: 'Europe/London', reducedMotion: 'reduce', contextOptions: { reducedMotion: 'reduce' }, launchOptions: { args: ['--disable-gpu', '--disable-threaded-scrolling', '--disable-partial-raster', '--num-raster-threads=1', '--disable-lcd-text'] }, baseURL: origin },
    webServer: { command: `bun run dev --port ${port} --strictPort`, url: origin, reuseExistingServer: false },
});
