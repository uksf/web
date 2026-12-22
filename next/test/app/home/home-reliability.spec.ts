import { expect, test } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl, mockApi } from '../mock-api';
import { homeNow, ironWake2, review, scheduleHandlers } from './home-fixtures';

test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(homeNow); });

const failed = () => HttpResponse.json({ error: 'boom', statusCode: 500 }, { status: 500 });
const mine = [{ account: { id: 'applicant-1', application: { recruiter: 'admin-1' } } }];

const sources = [
    { name: 'command requests', failRequests: true, failApplications: false, kept: /Review 1 application/ },
    { name: 'recruitment', failRequests: false, failApplications: true, kept: /Review 1 command request/ },
    { name: 'both sources', failRequests: true, failApplications: true, kept: null }
];
for (const { name, failRequests, failApplications, kept } of sources) {
    test(`Action needed never claims an all-clear when ${name} fail`, async ({ page }) => {
        let broken = true;
        await mockApi(page, { role: 'admin', extra: [
            http.get(`${apiUrl}/commandrequests`, () => broken && failRequests ? failed() : HttpResponse.json({ myRequests: [review(2)], otherRequests: [] })),
            http.get(`${apiUrl}/recruitment/applications/active`, () => broken && failApplications ? failed() : HttpResponse.json(mine))
        ] });
        await page.goto('/home');
        const card = page.getByTestId('action-needed');
        await expect(card).toContainText('Some actions could not be checked');
        await expect(card).not.toContainText('No action needed');
        if (kept) await expect(card.getByRole('link', { name: kept })).toBeVisible();
        broken = false;
        await card.getByRole('button', { name: 'Retry' }).click();
        await expect(card).not.toContainText('Some actions could not be checked');
        await expect(card.getByRole('link')).toHaveCount(2);
    });
}

test('Action needed refreshes recruitment assignments when an account changes', async ({ page }) => {
    let applications: unknown[] = [];
    const { hubs } = await mockApi(page, { role: 'admin', extra: [
        http.get(`${apiUrl}/commandrequests`, () => HttpResponse.json({ myRequests: [], otherRequests: [] })),
        http.get(`${apiUrl}/recruitment/applications/active`, () => HttpResponse.json(applications))
    ] });
    await page.goto('/home');
    const card = page.getByTestId('action-needed');
    await expect(card).toContainText('No action needed');
    await expect.poll(() => hubs.connected('all')).toBe(true);
    applications = mine;
    hubs.send('all', 'ReceiveAccountUpdate');
    await expect(card.getByRole('link', { name: /Review 1 application/ })).toBeVisible();
});

test('a future mission launched early on a stopped server is shown as upcoming, not live', async ({ page }) => {
    const early = { ...ironWake2, launchedAt: '2026-11-04T19:00:00Z', launchedServerId: 's1' };
    await mockApi(page, { role: 'admin', extra: [http.get(`${apiUrl}/gameservers`, () => HttpResponse.json({ servers: [] })), ...scheduleHandlers([early])] });
    await page.goto('/home');
    const hero = page.getByTestId('hero');
    await expect(hero.locator('h1')).toHaveText('Iron Wake 2');
    await expect(hero).toContainText('Next main op');
    await expect(page.getByTestId('countdown')).not.toContainText('Live');
    await expect(page.getByRole('region', { name: 'Live operation' })).toHaveCount(0);
});

const seasons = [
    { at: '2026-07-04T12:00:00Z', labels: ['BST · 13:00', 'CEST · 14:00', 'EDT · 08:00'], title: 'British Summer Time' },
    { at: '2026-11-04T12:00:00Z', labels: ['GMT · 12:00', 'CET · 13:00', 'EST · 07:00'], title: 'Greenwich Mean Time' }
];
for (const { at, labels, title } of seasons) {
    test(`the clocks name the zone in force on ${at.slice(0, 10)}`, async ({ page }) => {
        await page.clock.setFixedTime(new Date(at));
        await mockApi(page, { role: 'member' });
        await page.goto('/home');
        const zones = page.locator('.app-zones > span');
        await expect(zones).toHaveText(labels);
        await expect(zones.first()).toHaveAttribute('title', title);
    });
}
