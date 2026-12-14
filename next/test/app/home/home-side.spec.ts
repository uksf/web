import { expect, test } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl, mockApi } from '../mock-api';
import { actionHandlers, clearActions, fundingHandler, fundingMonths, homeNow, pendingActions, review } from './home-fixtures';

test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(homeNow); });

test('Action needed counts the command requests waiting on my review and the applications assigned to me', async ({ page }) => {
    const { calls } = await mockApi(page, { role: 'admin', extra: pendingActions() });
    await page.goto('/home');
    const card = page.getByTestId('action-needed');
    await expect(card.locator('h2 .n')).toHaveText('3');
    await expect(card.getByRole('link')).toHaveText(['how_to_regReview 2 command requestschevron_right', 'person_addReview 1 applicationchevron_right']);
    expect(calls).toEqual(expect.arrayContaining(['GET /commandrequests', 'GET /recruitment/applications/active']));
    await card.getByRole('link', { name: /Review 1 application/ }).click();
    await expect(page).toHaveURL(/\/recruitment$/);
    await page.goBack();
    await page.getByTestId('action-needed').getByRole('link', { name: /Review 2 command requests/ }).click();
    await expect(page).toHaveURL(/\/command\/requests$/);
});

test('Action needed says so when nothing waits on me', async ({ page }) => {
    await mockApi(page, { role: 'admin', extra: clearActions() });
    await page.goto('/home');
    const card = page.getByTestId('action-needed');
    await expect(card).toContainText('No action needed');
    await expect(card.locator('h2 .n')).toHaveCount(0);
});

test('Action needed refreshes when the command requests hub reports a change', async ({ page }) => {
    let requests = [review(2)];
    const { hubs } = await mockApi(page, { role: 'admin', extra: [http.get(`${apiUrl}/commandrequests`, () => HttpResponse.json({ myRequests: requests, otherRequests: [] })), ...actionHandlers([], []).slice(1)] });
    await page.goto('/home');
    await expect(page.getByTestId('action-needed')).toContainText('Review 1 command request');
    await expect.poll(() => hubs.connected('commandRequests')).toBe(true);
    requests = [review(0)];
    hubs.send('commandRequests', 'ReceiveRequestUpdate');
    await expect(page.getByTestId('action-needed')).toContainText('No action needed');
});

test('members without command or recruiter rights see no Action needed card and make no review calls', async ({ page }) => {
    const { calls } = await mockApi(page, { role: 'member', extra: [fundingHandler()] });
    await page.goto('/home');
    await expect(page.getByTestId('funding')).toBeVisible();
    await expect(page.getByTestId('action-needed')).toHaveCount(0);
    expect(calls).not.toContain('GET /commandrequests');
    expect(calls).not.toContain('GET /recruitment/applications/active');
});

test('Server funding shows this month from GET /funding', async ({ page }) => {
    const { calls } = await mockApi(page, { role: 'member', extra: [fundingHandler()] });
    await page.goto('/home');
    const card = page.getByTestId('funding');
    await expect(card.locator('.fv')).toHaveText('£72of £100 this month72%');
    await expect(card.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '72');
    await expect(card).toContainText('Covered by members · 19 days left');
    await expect(card.getByRole('link', { name: 'Donate' })).toHaveAttribute('href', fundingMonths.short.donateUrl);
    expect(calls).toContain('GET /funding');
});

for (const [state, raised, note, width] of [['start', '£10', 'Covered by members · 29 days left', '10'], ['met', '£100', '14 of you covered December. Thanks!', '100'], ['over', '£123', '17 of you covered December. Thanks!', '100']] as const) {
    test(`Server funding shows the ${state} state`, async ({ page }) => {
        await mockApi(page, { role: 'member', extra: [fundingHandler(fundingMonths[state])] });
        await page.goto('/home');
        const card = page.getByTestId('funding');
        await expect(card.locator('.fv b')).toHaveText(raised);
        await expect(card).toContainText(note);
        await expect(card.getByRole('progressbar')).toHaveAttribute('aria-valuenow', width);
        await expect(card).toHaveClass(state === 'start' ? 'pn fd' : 'pn fd ok');
    });
}

test('Server funding is hidden when the API has no funding endpoint', async ({ page }) => {
    const { calls } = await mockApi(page, { role: 'member' });
    await page.goto('/home');
    await expect(page.getByTestId('teamspeak')).toContainText('8 online');
    await expect.poll(() => calls.includes('GET /funding')).toBe(true);
    await expect(page.getByTestId('funding')).toHaveCount(0);
});
