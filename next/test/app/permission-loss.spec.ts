import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { accounts, apiUrl, mockApi, token, type MockHubs } from './mock-api';
import { personnelMocks } from './personnel/personnel-mocks';

async function dropPermissions(page: Page, hubs: MockHubs) {
    await expect.poll(() => hubs.connected('account')).toBe(true);
    hubs.send('account', 'ReceiveAccountUpdate');
    await expect(page).toHaveURL(/\/home$/);
}

test('losing DISCHARGES sends /personnel/discharges to /home and hides the discharge reason', async ({ page }) => {
    let dropped = false;
    const { hubs } = await mockApi(page, {
        role: 'admin',
        extra: [
            http.get(`${apiUrl}/auth/refresh`, () => HttpResponse.json({ token: dropped ? token('member') : token('admin') })),
            http.get(`${apiUrl}/accounts`, () => HttpResponse.json(dropped ? accounts.member : accounts.admin)),
            ...personnelMocks().handlers
        ]
    });
    await page.goto('/personnel/discharges');
    await page.getByRole('button', { name: /Ruben\.P/ }).click();
    await expect(page.getByText('Left to focus on studies')).toBeVisible();
    await expect(page).toHaveURL(/\/personnel\/discharges/);
    dropped = true;
    await dropPermissions(page, hubs);
    await expect(page.getByText('Left to focus on studies')).toHaveCount(0);
});

test('losing ADMIN sends /admin/variables to /home and hides Add variable', async ({ page }) => {
    let dropped = false;
    const { hubs } = await mockApi(page, {
        role: 'admin',
        extra: [
            http.get(`${apiUrl}/auth/refresh`, () => HttpResponse.json({ token: dropped ? token('member') : token('admin') })),
            http.get(`${apiUrl}/accounts`, () => HttpResponse.json(dropped ? accounts.member : accounts.admin)),
            http.get(`${apiUrl}/variables`, () => HttpResponse.json([{ key: 'DISCORD_CONNECTION_LOGGING', item: 'false' }]))
        ]
    });
    await page.goto('/admin/variables');
    await expect(page.getByRole('button', { name: 'Add variable' })).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/variables/);
    dropped = true;
    await dropPermissions(page, hubs);
    await expect(page.getByRole('button', { name: 'Add variable' })).toHaveCount(0);
});
