import { expect, test } from '@playwright/test';
import { origin } from '../origin';
import { apiUrl, mockApi } from './mock-api';

test('the app sends its sign-in and hub requests to the mocked API address only', async ({ page }) => {
    const contacted = new Set<string>();
    page.on('request', request => { if (/^http/.test(request.url())) contacted.add(new URL(request.url()).origin); });
    const { calls, hubs } = await mockApi(page, { role: 'member' });
    await page.goto('/home');
    await expect.poll(() => hubs.connected('notifications')).toBe(true);
    expect(calls).toContain('GET /auth/refresh');
    expect(calls).toContain('POST /hub/notifications/negotiate');
    expect([...contacted].sort()).toEqual([origin, apiUrl].sort());
});
