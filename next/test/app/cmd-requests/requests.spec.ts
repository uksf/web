import { expect, test, type Page } from '@playwright/test';
import { history, myRequests, otherRequests } from './fixtures';
import { openRequests, type Sent } from './handlers';

const card = (page: Page, name: string) => page.getByRole('article', { name });
const reviewCalls = (sent: Sent[]) => sent.filter(call => call.method === 'PATCH');

test('a London summer LOA card displays the civil day', async ({ page }) => {
    const request = otherRequests[0];
    await openRequests(page, { other: [{ ...request, data: { ...request.data, displayFrom: '2027-06-30T23:00:00Z', displayValue: '2027-07-01T22:59:59Z' } }] });
    await expect(card(page, 'Loa for Pte.Fenwick.C')).toContainText('Thu 1 Jul');
    await expect(card(page, 'Loa for Pte.Fenwick.C')).not.toContainText('Wed 30 Jun');
});

test('lists requests waiting on you and other requests from the API', async ({ page }) => {
    const { calls } = await openRequests(page);
    await expect(page.getByRole('region', { name: 'Waiting on you' }).getByRole('article')).toHaveCount(3);
    await expect(page.getByRole('region', { name: 'Other requests' }).getByRole('article')).toHaveCount(3);
    await expect(card(page, 'Promotion for Pte.Ellingham.O')).toContainText('Private');
    await expect(card(page, 'Promotion for Pte.Ellingham.O')).toContainText('Lance Corporal');
    await expect(card(page, 'Loa for Pte.Fenwick.C')).toContainText('Sat 12 Dec');
    expect(calls).toContain('GET /commandrequests');
});

test('approve sends the review and refreshes the list', async ({ page }) => {
    const { sent, calls } = await openRequests(page);
    await card(page, 'Promotion for Pte.Ellingham.O').getByRole('button', { name: 'Approve' }).click();
    await expect(card(page, 'Promotion for Pte.Ellingham.O')).toHaveCount(0);
    expect(reviewCalls(sent)).toEqual([{ method: 'PATCH', path: '/commandrequests/r1', body: { reviewState: 0, overriden: false } }]);
    expect(calls.filter(call => call === 'GET /commandrequests').length).toBeGreaterThan(1);
});

test('a review refreshes the mounted recent history', async ({ page }) => {
    const recent = [history[0]];
    await openRequests(page, { history: recent });
    const side = page.getByRole('region', { name: 'History' });
    await expect(side).toContainText('Pte.Kowalski.J');
    recent.unshift({ ...history[0], data: { ...history[0].data, id: 'r1', displayRecipient: 'Pte.Ellingham.O' } });
    await card(page, 'Promotion for Pte.Ellingham.O').getByRole('button', { name: 'Approve' }).click();
    await expect(card(page, 'Promotion for Pte.Ellingham.O')).toHaveCount(0);
    await expect(side).toContainText('Pte.Ellingham.O');
});

test('a hub update refreshes the mounted recent history', async ({ page }) => {
    const recent = [history[0]];
    const { hubs } = await openRequests(page, { history: recent });
    const side = page.getByRole('region', { name: 'History' });
    await expect(side).toContainText('Pte.Kowalski.J');
    await expect.poll(() => hubs.connected('commandRequests')).toBe(true);
    recent.unshift({ ...history[0], data: { ...history[0].data, id: 'r1', displayRecipient: 'Pte.Ellingham.O' } });
    hubs.send('commandRequests', 'ReceiveRequestUpdate');
    await expect(side).toContainText('Pte.Ellingham.O');
});

test('reject sends a rejected review', async ({ page }) => {
    const { sent } = await openRequests(page);
    await card(page, 'Role for Pte.Ellingham.O').getByRole('button', { name: 'Reject' }).click();
    await expect(card(page, 'Role for Pte.Ellingham.O')).toHaveCount(0);
    expect(reviewCalls(sent)).toEqual([{ method: 'PATCH', path: '/commandrequests/r2', body: { reviewState: 1, overriden: false } }]);
});

test('override menu approves or rejects for every reviewer and closes with Escape', async ({ page }) => {
    const { sent } = await openRequests(page);
    const loa = card(page, 'Loa for Pte.Fenwick.C');
    await loa.getByRole('button', { name: 'Override' }).click();
    await expect(loa.getByRole('menu')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(loa.getByRole('menu')).toHaveCount(0);
    await loa.getByRole('button', { name: 'Override' }).click();
    await loa.getByRole('menuitem', { name: 'Override reject' }).click();
    await expect.poll(() => reviewCalls(sent)).toEqual([{ method: 'PATCH', path: '/commandrequests/r4', body: { reviewState: 1, overriden: true } }]);
});

test('review and override only show when the rules allow them', async ({ page }) => {
    const soloOverride = { ...myRequests[2], data: { ...myRequests[2].data, id: 'solo', displayRecipient: 'Pte.Solo.A' }, reviews: [{ id: 'admin-1', name: 'SqnLdr.Hartley.J', state: 2 }] };
    const reviewed = { ...myRequests[0], data: { ...myRequests[0].data, id: 'done', displayRecipient: 'Pte.Done.B' }, reviews: [{ id: 'admin-1', name: 'SqnLdr.Hartley.J', state: 0 }, { id: 'x', name: 'Maj.Ashworth.R', state: 2 }] };
    await openRequests(page, { mine: [...myRequests, soloOverride, reviewed] });
    const promotion = card(page, 'Promotion for Pte.Ellingham.O');
    await expect(promotion.getByRole('button', { name: 'Approve' })).toBeVisible();
    await expect(promotion.getByRole('button', { name: 'Override' })).toHaveCount(0);
    await expect(card(page, 'Transfer for Pte.Wren.B').getByRole('button', { name: 'Override' })).toBeVisible();
    await expect(card(page, 'Transfer for Pte.Solo.A').getByRole('button', { name: 'Override' })).toHaveCount(0);
    await expect(card(page, 'Transfer for Pte.Solo.A').getByRole('button', { name: 'Approve' })).toBeVisible();
    await expect(card(page, 'Promotion for Pte.Done.B').getByRole('button', { name: /Approve|Reject/ })).toHaveCount(0);
    await expect(card(page, 'Loa for Pte.Fenwick.C').getByRole('button', { name: /Approve|Reject/ })).toHaveCount(0);
    await expect(card(page, 'Discharge for Pte.Gallagher.S').getByRole('button')).toHaveCount(0);
});

test('a failed review shows the API error and refetches', async ({ page }) => {
    const { calls } = await openRequests(page, { failWith: { status: 400, error: 'You have already reviewed this request' } });
    await card(page, 'Promotion for Pte.Ellingham.O').getByRole('button', { name: 'Approve' }).click();
    await expect(page.getByText('You have already reviewed this request')).toBeVisible();
    expect(calls.filter(call => call === 'GET /commandrequests').length).toBeGreaterThan(1);
});

test('empty and failed states come from the API response', async ({ page }) => {
    await openRequests(page, { mine: [], other: [] });
    await expect(page.getByText('Nothing is waiting on you')).toBeVisible();
    await expect(page.getByText('No other requests')).toBeVisible();
});

test('a failed load shows the failure state', async ({ page }) => {
    await openRequests(page, { failRequests: true });
    await expect(page.getByText('Requests failed to load')).toBeVisible();
});

test('a hub request update refetches the list', async ({ page }) => {
    const { hubs, calls } = await openRequests(page);
    await expect(card(page, 'Promotion for Pte.Ellingham.O')).toBeVisible();
    await expect.poll(() => hubs.connected('commandRequests')).toBe(true);
    const before = calls.filter(call => call === 'GET /commandrequests').length;
    hubs.send('commandRequests', 'ReceiveRequestUpdate');
    await expect.poll(() => calls.filter(call => call === 'GET /commandrequests').length).toBeGreaterThan(before);
});

test('members without command permission never load requests', async ({ page }) => {
    const { calls } = await openRequests(page, {}, { role: 'member' });
    await expect(page).not.toHaveURL(/\/command\/requests/);
    expect(calls).not.toContain('GET /commandrequests');
});

test.describe('phone', () => {
    test.use({ viewport: { width: 375, height: 812 } });

    test('opens a request sheet and reviews from it', async ({ page }) => {
        const { sent } = await openRequests(page);
        await page.getByRole('button', { name: /Promotion Pte.Ellingham.O/ }).click();
        const sheet = page.getByRole('dialog', { name: 'Promotion for Pte.Ellingham.O' });
        await expect(sheet).toContainText('Leads a fireteam well on main ops');
        await sheet.getByRole('button', { name: 'Approve' }).click();
        await expect(sheet).toHaveCount(0);
        expect(reviewCalls(sent)).toEqual([{ method: 'PATCH', path: '/commandrequests/r1', body: { reviewState: 0, overriden: false } }]);
    });

    test('an overridable request sheet offers override and closes with Escape', async ({ page }) => {
        const { sent } = await openRequests(page);
        await page.getByRole('button', { name: /LOA Pte.Fenwick.C/ }).click();
        const sheet = page.getByRole('dialog', { name: 'Loa for Pte.Fenwick.C' });
        await expect(sheet.getByRole('button', { name: 'Approve', exact: true })).toHaveCount(0);
        await page.keyboard.press('Escape');
        await expect(sheet).toHaveCount(0);
        await page.getByRole('button', { name: /LOA Pte.Fenwick.C/ }).click();
        await sheet.getByRole('button', { name: 'Override approve' }).click();
        await expect.poll(() => reviewCalls(sent)).toEqual([{ method: 'PATCH', path: '/commandrequests/r4', body: { reviewState: 0, overriden: true } }]);
    });
});
