import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl, mockApi, type Role } from '../mock-api';
import { homeNow, ironWake2, mainServer, scheduleHandlers } from './home-fixtures';

const early = { ...ironWake2, launchedAt: '2026-11-04T19:00:00Z', launchedServerId: 's-main' };

async function open(page: Page, role: Role, servers: Parameters<typeof http.get>[1]) {
    await page.clock.setFixedTime(homeNow);
    await mockApi(page, { role, extra: [http.get(`${apiUrl}/gameservers`, servers), ...scheduleHandlers([early])] });
    await page.goto('/home');
    await expect(page.getByTestId('hero').locator('h1')).toHaveText('Iron Wake 2');
}

async function expectUpcoming(page: Page) {
    await expect(page.getByTestId('hero').locator('.k').first()).toHaveText('Next main op · Operation Iron Wake');
    await expect(page.getByTestId('countdown')).toHaveText(/2d 23h\s*until start/);
    await expect(page.getByRole('region', { name: 'Live operation' })).toHaveCount(0);
}

test('an early launch is shown as upcoming while the server state has not arrived, and after it reports stopped', async ({ page }) => {
    let release!: () => void;
    const held = new Promise<void>(resolve => { release = resolve; });
    let answered = false;
    await open(page, 'admin', async () => {
        await held;
        answered = true;
        return HttpResponse.json({ servers: [] });
    });
    await expectUpcoming(page);
    release();
    await expect.poll(() => answered).toBe(true);
    await expectUpcoming(page);
});

test('an early launch is shown as upcoming when the server state fails to load', async ({ page }) => {
    await open(page, 'admin', () => HttpResponse.json({ error: 'Servers unavailable', statusCode: 500 }, { status: 500 }));
    await expectUpcoming(page);
});

test('an early launch is live only once its server is confirmed running', async ({ page }) => {
    await open(page, 'admin', () => HttpResponse.json({ servers: [mainServer] }));
    await expect(page.getByRole('region', { name: 'Live operation' })).toContainText('Iron Wake 2 is live');
    await expect(page.getByTestId('hero').locator('.k').first()).toHaveText('Live now · Operation Iron Wake');
});

test('members, who cannot read server state, see an early launch as upcoming', async ({ page }) => {
    await open(page, 'member', () => HttpResponse.json({ servers: [mainServer] }));
    await expectUpcoming(page);
});
