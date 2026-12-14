import { expect, test } from '@playwright/test';
import { history } from './fixtures';
import { openRequests, type Sent } from './handlers';

const historyGets = (sent: Sent[]) => sent.filter(call => call.path.startsWith('/commandrequests/history')).map(call => call.path);

test('the requests page shows the five newest history items with outcomes', async ({ page }) => {
    const { sent } = await openRequests(page);
    const side = page.getByRole('region', { name: 'History' });
    await expect(side.getByText('Approved · 3 Dec · Maj.Ashworth.R and You')).toBeVisible();
    await expect(side.getByText('Rejected · 2 Dec · WO2.Kendrick.D')).toBeVisible();
    await expect(side.getByText('Overridden · 29 Nov · Maj.Ashworth.R')).toBeVisible();
    expect(historyGets(sent)).toContain('/commandrequests/history?page=1&pageSize=5');
    await side.getByRole('link', { name: 'All history' }).click();
    await expect(page).toHaveURL(/\/command\/requests\/history$/);
});

test('history pages, filters and expands archived requests', async ({ page }) => {
    const { sent } = await openRequests(page, {}, {}, '/command/requests/history');
    await expect(page.getByText('1 – 50 of 1,624')).toBeVisible();
    await expect(page.getByText('Approval overridden by Maj.Ashworth.R')).toBeVisible();
    await page.getByRole('button', { name: /Transfer Pte.Abernethy.F/ }).click();
    await expect(page.getByText('Asked by Lt.Varley.M on 2 Dec 2026')).toBeVisible();
    await page.getByRole('link', { name: '2', exact: true }).click();
    await expect(page).toHaveURL(/page=2/);
    await page.getByLabel('Filter by member or type').fill('Fenwick');
    await expect.poll(() => historyGets(sent)).toContain('/commandrequests/history?page=1&pageSize=50&query=Fenwick');
    expect(historyGets(sent)).toContain('/commandrequests/history?page=2&pageSize=50');
});

test('a legacy row with no state shows an unknown state, not a decision', async ({ page }) => {
    const legacy = { ...history[0], state: null, overridden: false, reviews: [] };
    await openRequests(page, { history: [legacy] }, {}, '/command/requests/history');
    const row = page.getByRole('button', { name: /Promotion Pte.Kowalski.J/ });
    await expect(row).toContainText('State unknown');
    await expect(row).not.toContainText(/Approved|Rejected/);
    await page.goto('/command/requests');
    const side = page.getByRole('region', { name: 'History' });
    await expect(side.getByText('Unknown · 3 Dec')).toBeVisible();
    await expect(side.getByText('Pte.Kowalski.J promotion, state unknown')).toBeVisible();
});

test('a filter with a control character is sent without it', async ({ page }) => {
    const { sent } = await openRequests(page, {}, {}, '/command/requests/history');
    await expect(page.getByText('1 – 50 of 1,624')).toBeVisible();
    await page.getByLabel('Filter by member or type').fill('Fen\u0007wick');
    await expect.poll(() => historyGets(sent)).toContain('/commandrequests/history?page=1&pageSize=50&query=Fenwick');
    await expect(page.getByText('History failed to load')).toHaveCount(0);
    expect(historyGets(sent).some(path => path.includes('%07'))).toBe(false);
});

test('an empty history says so', async ({ page }) => {
    await openRequests(page, { history: [] }, {}, '/command/requests/history');
    await expect(page.getByText('No decided requests yet')).toBeVisible();
});

test.describe('phone', () => {
    test.use({ viewport: { width: 375, height: 812 } });

    test('opens a history sheet with the outcome', async ({ page }) => {
        await openRequests(page);
        await page.getByRole('button', { name: /Promotion Pte.Kowalski.J/ }).click();
        const sheet = page.getByRole('dialog');
        await expect(sheet).toContainText('Approved by Maj.Ashworth.R and You');
        await page.keyboard.press('Escape');
        await expect(sheet).toHaveCount(0);
    });
});
