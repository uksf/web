import { expect, test } from '@playwright/test';
import { http } from 'msw';
import { apiUrl, mockApi } from '../mock-api';
import { recruiterOptions } from './rec-mock';

test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-09T12:00:00Z'));
    await page.setViewportSize({ width: 1440, height: 1400 });
});

const hold = () => {
    let release = () => {};
    const held = new Promise<void>(resolve => { release = resolve; });
    return { held, release };
};

test('an approval that settles after leaving the application still refreshes the list, history and statistics', async ({ page }) => {
    const { mock } = recruiterOptions();
    const post = hold();
    const { calls } = await mockApi(page, { ...mock, extra: [http.post(`${apiUrl}/recruitment/applications/tom`, async () => { await post.held; }), ...mock.extra!] });
    await page.goto('/recruitment');
    await expect(page.getByTestId('history').locator('a.rcr')).toHaveCount(15);
    await page.getByRole('link', { name: 'Tom Mercer' }).first().click();
    await page.getByRole('button', { name: 'Approve' }).click();
    await page.getByRole('link', { name: 'Back to recruitment' }).click();
    await expect(page.getByTestId('history').locator('a.rcr')).toHaveCount(15);
    const count = (prefix: string) => calls.filter(call => call.startsWith(prefix)).length;
    const before = { active: count('GET /recruitment/applications/active'), history: count('GET /recruitment/applications/completed'), stats: count('GET /recruitment/stats') };
    post.release();
    await expect.poll(() => count('GET /recruitment/applications/active')).toBeGreaterThan(before.active);
    await expect.poll(() => count('GET /recruitment/applications/completed')).toBeGreaterThan(before.history);
    await expect.poll(() => count('GET /recruitment/stats')).toBeGreaterThan(before.stats);
    expect(count('POST /recruitment/applications/tom')).toBe(1);
});

test('approve stays busy until the application refresh lands, so it posts once', async ({ page }) => {
    const { mock } = recruiterOptions();
    const detail = hold();
    const box = { approved: false };
    const { calls } = await mockApi(page, { ...mock, extra: [
        http.post(`${apiUrl}/recruitment/applications/tom`, () => { box.approved = true; }),
        http.get(`${apiUrl}/recruitment/applications/tom`, async () => { if (box.approved) await detail.held; }),
        ...mock.extra!
    ] });
    await page.goto('/recruitment/tom');
    const approve = page.getByRole('button', { name: 'Approve' });
    await approve.click();
    await expect.poll(() => calls.filter(call => call === 'GET /recruitment/applications/tom').length).toBe(2);
    await expect(approve).toBeDisabled();
    await approve.click({ force: true });
    detail.release();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tom MercerAccepted');
    expect(calls.filter(call => call === 'POST /recruitment/applications/tom')).toHaveLength(1);
});

test('an availability change that settles after leaving recruitment is kept in the activity panel', async ({ page }) => {
    const { mock } = recruiterOptions();
    const put = hold();
    const { calls } = await mockApi(page, { ...mock, extra: [http.put(`${apiUrl}/recruitment/recruiters/member-1/sr1-enabled`, async () => { await put.held; }), ...mock.extra!] });
    await page.goto('/recruitment');
    const own = () => page.getByTestId('activity').getByRole('switch', { name: 'SqnLdr.Hartley.J takes applications' });
    await expect(own()).toHaveAttribute('aria-checked', 'false');
    await own().click();
    await page.getByRole('link', { name: 'Tom Mercer' }).first().click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tom MercerWaiting');
    put.release();
    await expect.poll(() => calls.filter(call => call === 'PUT /recruitment/recruiters/member-1/sr1-enabled').length).toBe(1);
    await page.getByRole('link', { name: 'Back to recruitment' }).click();
    await expect(own()).toHaveAttribute('aria-checked', 'true');
});
