import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl, mockApi } from '../mock-api';
import { homeNow, ironWake2, liveIronWake2, scheduleHandlers } from './home-fixtures';

async function open(page: Page, now: Date, extra = scheduleHandlers([ironWake2])) {
    await page.clock.setFixedTime(now);
    await mockApi(page, { role: 'admin', extra });
    await page.goto('/home');
}

const northSpear = { ...ironWake2, id: 'ns1', title: 'North Spear 1', scheduledTime: '2026-11-02T19:30:00Z', warno: '' };

test('a past main op that never launched is not next and is not listed in the week ahead', async ({ page }) => {
    await open(page, homeNow, scheduleHandlers([northSpear, ironWake2]));
    await expect(page.getByTestId('hero').locator('h1')).toHaveText('Iron Wake 2');
    await expect(page.getByTestId('hero')).not.toContainText('North Spear 1');
    await expect(page.getByTestId('week')).toContainText('Iron Wake 2');
    await expect(page.getByTestId('week')).not.toContainText('North Spear 1');
});

test('a past launched mission is not live when its server is stopped', async ({ page }) => {
    const stopped = { ...liveIronWake2, id: 'ns1', title: 'North Spear 1', scheduledTime: '2026-11-01T19:30:00Z', launchedAt: '2026-11-01T19:30:00Z', launchedServerId: 's1' };
    await open(page, homeNow, [http.get(`${apiUrl}/gameservers`, () => HttpResponse.json({ servers: [] })), ...scheduleHandlers([stopped, ironWake2])]);
    await expect(page.getByTestId('hero').locator('h1')).toHaveText('Iron Wake 2');
    await expect(page.getByRole('region', { name: 'Live operation' })).toHaveCount(0);
    await expect(page.getByTestId('week')).not.toContainText('North Spear 1');
});
