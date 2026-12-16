import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { accounts, apiUrl, mockApi, token, type MockHubs } from '../mock-api';
import { homeNow, review } from './home-fixtures';

const forbiddenMessage = 'You do not have the permissions needed to view this page';
const roleClaim = 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role';
const requestsPath = '/commandrequests';
const applicationsPath = '/recruitment/applications/active';

async function open(page: Page, after: string[] | null) {
    await page.clock.setFixedTime(homeNow);
    let revoked = false;
    const allowed = (role: string) => !revoked || !after || after.includes(role);
    const denied = () => HttpResponse.json({ error: 'Forbidden', statusCode: 403 }, { status: 403 });
    const mocked = await mockApi(page, {
        role: 'admin',
        extra: [
            http.get(`${apiUrl}/auth/refresh`, () => HttpResponse.json({ token: revoked && after ? token('member', { [roleClaim]: after }) : token('admin') })),
            http.get(`${apiUrl}/accounts`, () => HttpResponse.json(accounts.admin)),
            http.get(`${apiUrl}${requestsPath}`, () => allowed('COMMAND') ? HttpResponse.json({ myRequests: [review(2), review(2)], otherRequests: [] }) : denied()),
            http.get(`${apiUrl}${applicationsPath}`, () => allowed('RECRUITER')
                ? HttpResponse.json([{ account: { id: 'applicant-1', application: { recruiter: 'admin-1' } } }]) : denied())
        ]
    });
    await page.goto('/home');
    const card = page.getByTestId('action-needed');
    await expect(card.getByRole('link')).toHaveText(['Review 2 command requests', 'Review 1 application']);
    return { ...mocked, card, revoke: () => { revoked = true; } };
}

async function accountUpdate(page: Page, hubs: MockHubs, calls: string[]) {
    await expect.poll(() => hubs.connected('account')).toBe(true);
    const refreshes = calls.filter(call => call === 'GET /auth/refresh').length;
    hubs.send('account', 'ReceiveAccountUpdate');
    await expect.poll(() => calls.filter(call => call === 'GET /auth/refresh').length).toBe(refreshes + 1);
    await expect.poll(() => calls.filter(call => call === 'GET /accounts').length).toBeGreaterThan(1);
}

const count = (calls: string[], path: string) => calls.filter(call => call === `GET ${path}`).length;

for (const { lost, kept, path, row, remaining } of [
    { lost: 'COMMAND', kept: ['RECRUITER'], path: requestsPath, row: 'Review 2 command requests', remaining: ['Review 1 application'] },
    { lost: 'RECRUITER', kept: ['COMMAND'], path: applicationsPath, row: 'Review 1 application', remaining: ['Review 2 command requests'] }
]) {
    test(`losing ${lost} on the same account while Home is open drops its row without asking for it again`, async ({ page }) => {
        const { calls, hubs, card, revoke } = await open(page, kept);
        const before = count(calls, path);
        revoke();
        await accountUpdate(page, hubs, calls);
        await expect(card.getByRole('link', { name: row })).toHaveCount(0);
        await expect(card.getByRole('link')).toHaveText(remaining);
        await page.waitForTimeout(300);
        expect(count(calls, path)).toBe(before);
        await expect(page.getByText(forbiddenMessage)).toHaveCount(0);
        await expect(page).toHaveURL(/\/home$/);
    });
}

test('a refresh that keeps the same permissions keeps cached data and hub connections', async ({ page }) => {
    const { calls, hubs, card } = await open(page, null);
    const requests = count(calls, requestsPath);
    const negotiated = hubs.negotiated.length;
    await accountUpdate(page, hubs, calls);
    await page.waitForTimeout(300);
    expect([count(calls, requestsPath), hubs.negotiated.length]).toEqual([requests, negotiated]);
    await expect(card.getByRole('link')).toHaveText(['Review 2 command requests', 'Review 1 application']);
});
