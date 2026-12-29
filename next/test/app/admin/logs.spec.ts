import { expect, test } from '@playwright/test';
import { adminApi, apiError, route } from './admin-mocks';
import { auditRows, basicRows, discordRows, errorRows, paged } from './log-fixtures';

test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 1440, height: 1000 }); });

test('Audit loads the first page from the API, pages forward and opens an entry', async ({ page }) => {
    const { recorder } = await adminApi(page, recorder => [route(recorder, 'get', '/logging/audit', paged(auditRows, 1482))]);
    await page.goto('/admin/audit');
    await expect(page.getByText('1,482 entries')).toBeVisible();
    expect(recorder.last('GET', '/logging/audit')?.query).toEqual({ page: '1', pageSize: '25', sortDirection: '1', sortField: 'timestamp', filter: '' });
    await expect(page.locator('.lr:not(.lh)')).toHaveCount(auditRows.length);
    await expect(page.locator('.lr:not(.lh) .mono').first()).toHaveText('26 Oct 2026, 21:08:17');
    await expect(page.locator('.lr:not(.lh)').first()).toContainText("SqnLdr.Hartley.JGame server stopped 'Main'");
    await expect(page.getByText('1 – 25 of 1,482')).toBeVisible();
    await page.locator('.lr:not(.lh)').nth(4).click();
    await expect(page.locator('.lr.op')).toContainText('Discharge request approved');
    await expect(page.locator('.lgx:has(> .op)').getByRole('button', { name: 'Copy entry' })).toBeVisible();
    await page.getByRole('button', { name: 'Next page' }).click();
    await expect.poll(() => recorder.last('GET', '/logging/audit')?.query.page).toBe('2');
    await expect(page).toHaveURL(/page=1/);
});

test('Audit filter is debounced, lower-cased and kept in the URL', async ({ page }) => {
    const { recorder } = await adminApi(page, recorder => [route(recorder, 'get', '/logging/audit', request => paged(new URL(request.url).searchParams.get('filter') ? auditRows.slice(0, 2) : auditRows, 40))]);
    await page.goto('/admin/audit');
    await page.getByRole('textbox', { name: 'Filter' }).fill('Game Server ');
    await expect.poll(() => recorder.last('GET', '/logging/audit')?.query.filter).toBe('game server');
    await expect(page).toHaveURL(/filter=game\+server/);
    await expect(page.locator('.lr:not(.lh)')).toHaveCount(2);
    await page.reload();
    await expect(page.getByRole('textbox', { name: 'Filter' })).toHaveValue('game server');
});

test('Audit refreshes when the admin hub sends a new log', async ({ page }) => {
    let rows = auditRows.slice(1);
    const { hubs } = await adminApi(page, recorder => [route(recorder, 'get', '/logging/audit', () => paged(rows))]);
    await page.goto('/admin/audit');
    await expect(page.locator('.lr:not(.lh)')).toHaveCount(rows.length);
    await expect.poll(() => hubs.connected('admin')).toBe(true);
    rows = auditRows;
    hubs.send('admin', 'ReceiveLog', {});
    await expect(page.locator('.lr:not(.lh)')).toHaveCount(auditRows.length);
});

test('desktop log times show seconds on Audit, Errors, Logs and Discord', async ({ page }) => {
    await adminApi(page, recorder => [
        route(recorder, 'get', '/logging/audit', paged(auditRows)),
        route(recorder, 'get', '/logging/error', paged(errorRows)),
        route(recorder, 'get', '/logging/basic', paged(basicRows)),
        route(recorder, 'get', '/logging/discord', paged(discordRows))
    ]);
    const times = [
        ['/admin/audit', '26 Oct 2026, 21:08:17'],
        ['/admin/errors', '23 Oct 2026, 01:52:54'],
        ['/admin/logs', '26 Oct 2026, 18:54:25'],
        ['/admin/discord', '17 Oct 2026, 14:23:00']
    ] as const;
    for (const [path, time] of times) {
        await page.goto(path);
        await expect(page.locator('.lr:not(.lh) .mono').first(), path).toHaveText(time);
    }
});

test('Errors open to show the request detail', async ({ page }) => {
    await adminApi(page, recorder => [route(recorder, 'get', '/logging/error', paged(errorRows))]);
    await page.goto('/admin/errors');
    await expect(page.getByText('4 entries')).toBeVisible();
    await page.locator('.lr:not(.lh)').nth(2).click();
    await expect(page.locator('.lx dl')).toContainText('URL/modpack/builds/963/rebuild');
    await expect(page.locator('.lx dl')).toContainText('ExceptionNullReferenceException');
    await page.locator('.lr.op').click();
    await expect(page.locator('.lx')).toHaveCount(0);
});

test('Logs level chips filter through the API and the empty filter state clears', async ({ page }) => {
    const { recorder } = await adminApi(page, recorder => [route(recorder, 'get', '/logging/basic', request => new URL(request.url).searchParams.get('levels') ? paged([]) : paged(basicRows, 9316))]);
    await page.goto('/admin/logs');
    await expect(page.getByText('9,316 entries')).toBeVisible();
    expect(recorder.last('GET', '/logging/basic')?.query.levels).toBeUndefined();
    await page.getByRole('button', { name: 'Error', exact: true }).click();
    await expect.poll(() => recorder.last('GET', '/logging/basic')?.query.levels).toBe('ERROR');
    await expect(page.getByText('No entries match the filter')).toBeVisible();
    await expect(page).toHaveURL(/levels=ERROR/);
    await page.getByRole('button', { name: 'Clear filter' }).click();
    await expect(page.getByText('9,316 entries')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Error', exact: true })).toHaveAttribute('aria-pressed', 'false');
});

test('Discord event chips send the API event names', async ({ page }) => {
    const { recorder } = await adminApi(page, recorder => [route(recorder, 'get', '/logging/discord', paged(discordRows, 311))]);
    await page.goto('/admin/discord?events=Left');
    await expect(page.getByText('311 entries')).toBeVisible();
    expect(recorder.last('GET', '/logging/discord')?.query.eventTypes).toBe('Left');
    await page.getByRole('button', { name: 'Message deleted' }).click();
    await expect.poll(() => recorder.last('GET', '/logging/discord')?.query.eventTypes).toBe('Left,Message_Deleted');
    await expect(page.locator('.lr:not(.lh)').first()).toContainText('JOINEDredwing1229566668370055772Joined (No connected account)');
});

test('The filter box follows browser Back, and a chip during typing is kept', async ({ page }) => {
    const { recorder } = await adminApi(page, recorder => [route(recorder, 'get', '/logging/discord', request => paged(discordRows, 311))]);
    await page.goto('/admin/discord');
    const box = page.getByRole('textbox', { name: 'Filter' });
    await box.fill('alpha');
    await expect(page).toHaveURL(/filter=alpha/);
    await box.fill('beta');
    await expect(page).toHaveURL(/filter=beta/);
    await page.goBack();
    await expect(page).toHaveURL(/filter=alpha/);
    await expect(box).toHaveValue('alpha');
    await box.fill('delta');
    await page.getByRole('button', { name: 'Joined', exact: true }).click();
    await expect(page).toHaveURL(/events=Joined/);
    await expect(page).toHaveURL(/filter=delta/);
    await expect.poll(() => recorder.last('GET', '/logging/discord')?.query).toMatchObject({ filter: 'delta', eventTypes: 'Joined' });
});

test('a log that fails to load shows the failed state and retries', async ({ page }) => {
    let fail = true;
    await adminApi(page, recorder => [route(recorder, 'get', '/logging/audit', () => fail ? apiError('Database unavailable', 500) : paged(auditRows))]);
    await page.goto('/admin/audit');
    await expect(page.getByRole('alert')).toContainText('Database unavailable');
    fail = false;
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.locator('.lr:not(.lh)')).toHaveCount(auditRows.length);
});

test('Audit on a phone lists entries as cards that open', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await adminApi(page, recorder => [route(recorder, 'get', '/logging/audit', paged(auditRows, 1482))]);
    await page.goto('/admin/audit');
    await expect(page.locator('.qr')).toHaveCount(auditRows.length);
    await page.locator('.qr').nth(3).click();
    await expect(page.locator('.qr').nth(3)).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByText('1 – 25 of 1,482')).toBeVisible();
});

test('a member is sent home from Admin', async ({ page }) => {
    await adminApi(page, () => [], { role: 'member' });
    await page.goto('/admin/audit');
    await expect(page).toHaveURL(/\/home$/);
});
