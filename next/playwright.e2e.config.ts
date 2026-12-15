import { defineConfig } from '@playwright/test';

const port = Number(process.env.E2E_WEB_PORT ?? 4300);
const origin = `http://localhost:${port}`;

export default defineConfig({
    testDir: './test/e2e',
    workers: 1,
    expect: { timeout: 30_000 },
    use: { browserName: 'chromium', locale: 'en-GB', timezoneId: 'Europe/London', baseURL: origin },
    webServer: { command: `bunx vite --host localhost --port ${port} --strictPort`, url: origin, reuseExistingServer: false, env: { VITE_API_URL: process.env.E2E_API_URL ?? 'http://localhost:5500' } }
});
