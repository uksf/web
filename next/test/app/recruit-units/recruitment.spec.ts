import { expect, test } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl, mockApi } from '../mock-api';
import { funnel } from './rec-fixtures';
import { recruiterOptions } from './rec-mock';

const now = new Date('2026-12-09T12:00:00Z');

test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(now);
    await page.setViewportSize({ width: 1440, height: 1400 });
});

test('a member without RECRUITER is sent home from recruitment', async ({ page }) => {
    await mockApi(page, { role: 'member' });
    await page.goto('/recruitment');
    await expect(page).toHaveURL(/\/home$/);
    await page.goto('/recruitment/tom');
    await expect(page).toHaveURL(/\/home$/);
});

test('recruiter sees their applications, others, history, activity and statistics from the API', async ({ page }) => {
    const { mock, api } = recruiterOptions();
    const { calls } = await mockApi(page, mock);
    await page.goto('/recruitment');
    const cards = page.getByTestId('applicant-card');
    await expect(cards).toHaveCount(4);
    await expect(page.locator('.rch').first()).toHaveText('Yours1');
    await expect(cards.first()).toContainText('Liam Doyle');
    await expect(cards.first()).toContainText('Applied 5 Dec 2026');
    await expect(cards.first()).toContainText('Online as Rct.Doyle.L');
    await expect(cards.nth(1)).toContainText('Tom Mercer');
    await expect(cards.nth(2)).toContainText('Offline');
    await expect(cards.first().getByRole('link', { name: 'l.doyle@example.com' })).toHaveAttribute('href', 'mailto:l.doyle@example.com');
    await expect(cards.first().getByRole('link', { name: 'Steam profile' })).toHaveAttribute('href', 'https://steamcommunity.com/profiles/doyle');
    const colours = await page.locator('.rcp').evaluateAll(chips => chips.map(chip => getComputedStyle(chip).getPropertyValue('--pc').trim()));
    expect(colours).toEqual(['#c9bfab', '#6fb87a', '#e0b040', '#ef6b5f']);
    await expect(page.locator('.rcp').first()).toHaveText('schedule4 days');
    const history = page.getByTestId('history');
    await expect(history.locator('a.rcr')).toHaveCount(15);
    await expect(history.locator('a.rcr').first()).toContainText('Quarry.Z');
    await expect(history.locator('a.rcr').first()).toContainText('Accepted 27 Nov');
    const outcomes = await history.locator('.o').evaluateAll(items => items.slice(0, 6).map(item => getComputedStyle(item).getPropertyValue('--oc').trim()));
    expect(outcomes).toEqual(['#6fb87a', '#ef6b5f', '#6fb87a', '#ef6b5f', '#6fb87a', '#e0b040']);
    await expect(history.locator('a.rcr').nth(5).locator('.o')).toHaveText('person_offDischarged');
    await expect(page.getByTestId('history-range')).toHaveText('1 – 15 of 214');
    expect(api.sent.find(item => item.path.startsWith('/recruitment/applications/completed'))?.path).toBe('/recruitment/applications/completed?page=1&pageSize=15&query=&sortMode=dateCompleted&sortDirection=-1&recruiterId=');
    await expect(page.getByTestId('activity').locator('.rca:not(.h)')).toHaveCount(3);
    await expect(page.getByTestId('activity')).toContainText('Sgt.Thackeray.B1412264');
    await expect(page.getByTestId('statistics')).toContainText('Viewed the info page412');
    await expect(page.getByTestId('statistics')).toContainText('Pressed Next9623%');
    await expect(page.getByTestId('statistics')).toContainText('All visitors1m 12s');
    for (const path of ['GET /recruitment/applications/active', 'GET /recruitment/recruiters', 'GET /recruitment/stats', 'GET /application/analytics/funnel', 'GET /teamspeak/doyle/onlineUserDetails']) expect(calls).toContain(path);
    await page.getByRole('radio', { name: 'Total' }).click();
    await expect(page.getByTestId('statistics')).toContainText('Viewed the info page5120');
    await expect(page.getByTestId('statistics')).toContainText('Accepted1896');
    await cards.nth(1).getByRole('link', { name: 'Tom Mercer' }).click();
    await expect(page).toHaveURL(/\/recruitment\/tom$/);
});

test('statistics round durations before splitting minutes and seconds', async ({ page }) => {
    const { mock } = recruiterOptions();
    mock.extra = [http.get(`${apiUrl}/application/analytics/funnel`, () => HttpResponse.json({
        ...funnel,
        lastMonth: { ...funnel.lastMonth, avgDuration: { overall: 59.6, bounced: 119.6, proceeded: 0 } }
    })), ...(mock.extra ?? [])];
    await mockApi(page, mock);
    await page.goto('/recruitment');
    const stats = page.getByTestId('statistics');
    await expect(stats).toContainText('All visitors1m 00s');
    await expect(stats).toContainText('Left without Next2m 00s');
    await expect(stats).toContainText('Pressed Next0s');
});

test('history search shows a visible keyboard focus indicator', async ({ page }) => {
    const { mock } = recruiterOptions();
    await mockApi(page, mock);
    await page.goto('/recruitment');
    const input = page.getByRole('textbox', { name: 'Search history' });
    await input.focus();
    await expect(input).toBeFocused();
    const style = await input.evaluate(element => ({ style: getComputedStyle(element).outlineStyle, width: getComputedStyle(element).outlineWidth }));
    expect(style.style).not.toBe('none');
    expect(style.width).not.toBe('0px');
});

test('account updates refresh the active list, history and statistics', async ({ page }) => {
    const { mock } = recruiterOptions();
    const { calls, hubs } = await mockApi(page, mock);
    await page.goto('/recruitment');
    await expect(page.getByTestId('history').locator('a.rcr')).toHaveCount(15);
    await expect.poll(() => hubs.connected('all')).toBe(true);
    const count = (prefix: string) => calls.filter(call => call.startsWith(prefix)).length;
    const active = count('GET /recruitment/applications/active');
    const history = count('GET /recruitment/applications/completed');
    const stats = count('GET /recruitment/stats');
    hubs.send('all', 'ReceiveAccountUpdate', 'tom');
    await expect.poll(() => count('GET /recruitment/applications/active')).toBeGreaterThan(active);
    await expect.poll(() => count('GET /recruitment/applications/completed')).toBeGreaterThan(history);
    await expect.poll(() => count('GET /recruitment/stats')).toBeGreaterThan(stats);
});

test('history search, SR1 filter, sort and paging call the API and keep the URL', async ({ page }) => {
    const { mock, api } = recruiterOptions();
    await mockApi(page, mock);
    await page.goto('/recruitment');
    const completed = () => api.sent.filter(item => item.path.startsWith('/recruitment/applications/completed')).at(-1)?.path ?? '';
    await page.getByRole('button', { name: 'Next page' }).click();
    await expect(page.getByTestId('history-range')).toHaveText('16 – 30 of 214');
    await expect.poll(completed).toContain('page=2&');
    await page.getByRole('button', { name: 'Previous page' }).click();
    await expect(page.getByTestId('history-range')).toHaveText('1 – 15 of 214');
    await page.getByRole('textbox', { name: 'Search history' }).fill('lusk and m');
    await expect.poll(completed).toContain('query=lusk%26%26m');
    await expect(page).toHaveURL(/filter=lusk\+and\+m/);
    await page.getByRole('textbox', { name: 'Search history' }).fill('');
    await page.getByRole('combobox', { name: 'SR1' }).click();
    await page.getByRole('option', { name: 'Cpl.Okafor.N' }).click();
    await expect.poll(completed).toContain('query=&sortMode=dateCompleted&sortDirection=-1&recruiterId=r-okafor');
    await expect(page.getByTestId('history').locator('a.rcr').first()).toContainText('Prentice.V');
    await page.getByRole('combobox', { name: 'Sort' }).click();
    await page.getByRole('option', { name: 'Name, A to Z' }).click();
    await expect.poll(completed).toContain('sortMode=name&sortDirection=1');
    await expect(page).toHaveURL(/sort=name&dir=1/);
    await page.reload();
    await expect(page.getByRole('combobox', { name: 'Sort' })).toContainText('Name, A to Z');
    await expect(page.getByRole('combobox', { name: 'SR1' })).toContainText('Cpl.Okafor.N');
});

test('clearing the search and picking an SR1 on a slow CPU keeps both changes', async ({ page }) => {
    const { mock, api } = recruiterOptions();
    await mockApi(page, mock);
    await page.goto('/recruitment?filter=lusk+and+m');
    await expect(page.getByTestId('history').locator('a.rcr')).toHaveCount(0);
    const devtools = await page.context().newCDPSession(page);
    await devtools.send('Emulation.setCPUThrottlingRate', { rate: 6 });
    await page.getByRole('textbox', { name: 'Search history' }).fill('');
    await page.getByRole('combobox', { name: 'SR1' }).click();
    await page.getByRole('option', { name: 'Cpl.Okafor.N' }).click();
    await expect(page).toHaveURL(/filter=&.*recruiter=r-okafor/);
    await devtools.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await expect(page.getByTestId('history').locator('a.rcr').first()).toContainText('Prentice.V');
    expect(api.sent.filter(item => item.path.startsWith('/recruitment/applications/completed')).at(-1)?.path).toContain('query=&sortMode=dateCompleted&sortDirection=-1&recruiterId=r-okafor');
});

test('taking applications and the lead SR1 switches update account settings', async ({ page }) => {
    const { mock, api } = recruiterOptions({ lead: true });
    await mockApi(page, mock);
    await page.goto('/recruitment');
    await expect(page.getByText('You are not taking applications')).toBeVisible();
    await page.getByRole('switch', { name: 'Take applications' }).click();
    await expect(page.getByText('You are taking applications')).toBeVisible();
    expect(api.sent.at(-1)).toEqual({ method: 'PUT', path: '/recruitment/recruiters/member-1/sr1-enabled', body: { sr1Enabled: true } });
    await expect(page.getByTestId('activity').getByRole('switch')).toHaveCount(3);
    const okafor = page.getByRole('switch', { name: 'Cpl.Okafor.N takes applications' });
    await expect(okafor).toHaveAttribute('aria-checked', 'true');
    await okafor.click();
    await expect(okafor).toHaveAttribute('aria-checked', 'false');
    expect(api.sent.at(-1)).toEqual({ method: 'PUT', path: '/recruitment/recruiters/r-okafor/sr1-enabled', body: { sr1Enabled: false } });
});

test('an SR1 who is not lead can change only their own activity switch', async ({ page }) => {
    const { mock, api } = recruiterOptions();
    await mockApi(page, mock);
    await page.goto('/recruitment');
    const activity = page.getByTestId('activity');
    await expect(activity.locator('.rcon')).toHaveCount(2);
    const own = activity.getByRole('switch', { name: 'SqnLdr.Hartley.J takes applications' });
    await expect(own).toHaveAttribute('aria-checked', 'false');
    await own.click();
    await expect(own).toHaveAttribute('aria-checked', 'true');
    expect(api.sent.at(-1)).toEqual({ method: 'PUT', path: '/recruitment/recruiters/member-1/sr1-enabled', body: { sr1Enabled: true } });
});

test('a recruiter without an SR1 row sees only read-only statuses', async ({ page }) => {
    const { mock } = recruiterOptions({ withoutSr1: true });
    await mockApi(page, mock);
    await page.goto('/recruitment');
    await expect(page.getByTestId('activity').locator('.rcon')).toHaveCount(2);
    await expect(page.getByTestId('activity').getByRole('switch')).toHaveCount(0);
    await expect(page.getByRole('switch', { name: 'Take applications' })).toHaveCount(0);
});

test('account updates from another viewer refresh SR1 availability', async ({ page }) => {
    const { mock, api } = recruiterOptions();
    const { hubs } = await mockApi(page, mock);
    await page.goto('/recruitment');
    const own = page.getByTestId('activity').getByRole('switch', { name: 'SqnLdr.Hartley.J takes applications' });
    await expect(own).toHaveAttribute('aria-checked', 'false');
    await expect.poll(() => hubs.connected('all')).toBe(true);
    api.activity[2].account.settings.sr1Enabled = true;
    hubs.send('all', 'ReceiveAccountUpdate');
    await expect(own).toHaveAttribute('aria-checked', 'true');
});

test('a failed availability update retains the previous value and shows an error', async ({ page }) => {
    const { mock } = recruiterOptions({ failAvailability: true });
    await mockApi(page, mock);
    await page.goto('/recruitment');
    const own = page.getByTestId('activity').getByRole('switch', { name: 'SqnLdr.Hartley.J takes applications' });
    await own.click();
    await expect(page.getByRole('alert')).toContainText('Could not update application availability');
    await expect(own).toHaveAttribute('aria-checked', 'false');
});

test('no active applications shows the empty state; a failed list shows the failure', async ({ page }) => {
    const empty = recruiterOptions({ active: [] });
    await mockApi(page, empty.mock);
    await page.goto('/recruitment');
    await expect(page.getByTestId('no-active')).toContainText('No active applications');
    await expect(page.locator('.rch').first()).toHaveText('Active applications0');
});

test('a failed active list shows the failure state with retry', async ({ page }) => {
    const failed = recruiterOptions({ failActive: true });
    await mockApi(page, failed.mock);
    await page.goto('/recruitment');
    await expect(page.getByRole('alert')).toContainText('Active applications failed to load');
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
});

test('phone recruitment switches between applications, history and statistics tabs', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 1150 });
    const { mock } = recruiterOptions();
    await mockApi(page, mock);
    await page.goto('/recruitment');
    await expect(page.getByRole('tab', { name: 'Applications 4' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('applicant-card')).toHaveCount(4);
    await expect(page.locator('.pav')).toHaveCount(3);
    await page.getByRole('tab', { name: 'History' }).click();
    await expect(page.getByTestId('history').locator('a.rcr')).toHaveCount(15);
    await page.getByRole('tab', { name: 'Statistics' }).click();
    await expect(page.getByTestId('statistics')).toContainText('Funnel');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});

test('flag SVGs use unique clipPath ids and never render empty', async ({ page }) => {
    const { mock } = recruiterOptions();
    await mockApi(page, mock);
    await page.goto('/recruitment');
    await expect(page.getByTestId('applicant-card')).toHaveCount(4);
    const result = await page.locator('svg.fl').evaluateAll(svgs => {
        const ids = svgs.flatMap(svg => [...svg.querySelectorAll('clipPath[id]')].map(node => node.id));
        const empty = svgs.filter(svg => svg.childElementCount === 0).length;
        return { ids, unique: new Set(ids).size, empty };
    });
    expect(result.empty).toBe(0);
    expect(result.unique).toBe(result.ids.length);
});
