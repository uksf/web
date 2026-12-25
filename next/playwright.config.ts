import { defineConfig } from '@playwright/test';
import { existingBoardOrigin } from './scripts/board.mjs';

const isWorker = process.env.TEST_WORKER_INDEX !== undefined;
const existing = isWorker ? null : await existingBoardOrigin();
if (existing) process.env.BOARD_ORIGIN = existing;

export default defineConfig({
    testDir: './test',
    testIgnore: ['e2e/**'],
    workers: 2,
    expect: { timeout: 15_000 },
    use: { browserName: 'chromium', deviceScaleFactor: 1, locale: 'en-GB', timezoneId: 'Europe/London', reducedMotion: 'reduce', contextOptions: { reducedMotion: 'reduce' }, launchOptions: { args: ['--disable-gpu', '--disable-threaded-scrolling', '--disable-partial-raster', '--num-raster-threads=1', '--disable-lcd-text'] }, baseURL: process.env.BOARD_ORIGIN },
    webServer: existing ? undefined : { command: 'node scripts/board-server.mjs', env: { BOARD_OWNED: '1' }, wait: { stdout: /Board server: (?<board_origin>\S+)\n/ } },
});
