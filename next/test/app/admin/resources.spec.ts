import { expect, test } from '@playwright/test';
import { adminApi, apiError, route } from './admin-mocks';
import { emptyHistory, momentSample, nextSample, quietLive, resourceEvents, resourceHistory, resourceRuns, resourcesLive, runningServers, unsupportedLive, waitingLive } from './resource-fixtures';

test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 1440, height: 1000 }); });

type Reply = Parameters<typeof route>[3];
const resources = (live: Reply = resourcesLive, history: Reply = resourceHistory) => (page: Parameters<typeof adminApi>[0]) => adminApi(page, recorder => [
    route(recorder, 'get', '/resources/live', live),
    route(recorder, 'get', '/resources/runs', resourceRuns),
    route(recorder, 'get', '/resources/history', history),
    route(recorder, 'get', '/resources/events', resourceEvents),
    route(recorder, 'get', '/resources/sample', momentSample)
]);

test('Live loads the latest sample with alerts, servers, host tiles and charts', async ({ page }) => {
    const { recorder } = await resources()(page);
    await page.goto('/admin/resources');
    await expect(page.locator('.hb')).toContainText('2 alerts');
    await expect(page.locator('.hb')).toContainText('Arma server overloaded · Jarvis · 3 min');
    await expect(page.locator('.hb')).toContainText('Updated 20:14:56 · every 2 s');
    await expect(page.locator('.am2 .r:not(.hd)')).toHaveCount(3);
    await expect(page.locator('.am2 .r.red')).toContainText('Jarvis');
    await expect(page.locator('.ht .pn').first()).toContainText('41%');
    await expect(page.locator('.ht .pn').first()).toContainText('13.1 of 32 threads');
    await expect(page.locator('.hm2 > div')).toHaveCount(32);
    await expect(page.locator('.rc')).toHaveCount(6);
    expect(recorder.find('GET', '/resources/live')).toHaveLength(1);
    expect(recorder.find('GET', '/resources/runs')).toHaveLength(1);
});

test('Hovering a live chart shows that moment on every chart', async ({ page }) => {
    await resources()(page);
    await page.goto('/admin/resources');
    const chart = page.locator('.rc2').first();
    const box = (await chart.boundingBox())!;
    await chart.hover({ position: { x: box.width * 0.6, y: 40 } });
    await expect(page.locator('.rc2 .tt')).toHaveCount(6);
    await expect(page.locator('.rc2 .tt').first()).toContainText('Main');
    await page.getByRole('heading', { name: 'Admin' }).hover();
    await expect(page.locator('.rc2 .tt')).toHaveCount(0);
});

const monitoredServers = {
    servers: [{ id: 'srv-main', name: 'Main', status: { mission: 'Iron Wake 2', startedAt: '2026-12-12T18:52:00Z', aiCount: 182, running: true } }],
    instanceCount: 0,
    missions: []
};

test('Mission and AI come from the game-server API, not an invented live field', async ({ page }) => {
    const live = { supported: true, storing: true, samples: resourcesLive.samples, latest: resourcesLive.latest };
    const { hubs, recorder } = await adminApi(page, recorder => [
        route(recorder, 'get', '/resources/live', live),
        route(recorder, 'get', '/resources/runs', resourceRuns),
        route(recorder, 'get', '/gameservers', monitoredServers)
    ]);
    await page.goto('/admin/resources');
    const main = page.locator('.am2 .r').filter({ hasText: 'Main' });
    await expect(page.locator('.am2 .mu')).toContainText('Iron Wake 2 · started 18:52');
    await expect(main).toContainText('182');
    await expect(main).not.toContainText('41');
    expect(recorder.find('GET', '/gameservers')).toHaveLength(1);
    await expect.poll(() => hubs.connected('servers')).toBe(true);
    hubs.send('servers', 'ReceiveServerUpdate', { server: { ...monitoredServers.servers[0], status: { ...monitoredServers.servers[0].status, aiCount: 190 } }, instanceCount: 0 });
    await expect(main).toContainText('190');
});

test('A running server shows its mission, FPS and AI count', async ({ page }) => {
    const { hubs } = await resources()(page);
    await page.goto('/admin/resources');
    const main = page.locator('.am2 .r').filter({ hasText: 'Main' });
    await expect(main).toBeVisible();
    const tops = await page.locator('.am2 .r.hd span').evaluateAll(els => els.map(el => el.getBoundingClientRect().top));
    expect(tops, `header cells are not on one row: ${tops.join(',')}`).toHaveLength(8);
    expect(Math.max(...tops) - Math.min(...tops), `header cells are not on one row: ${tops.join(',')}`).toBeLessThan(20);
    await expect(page.locator('.am2 .mu')).toContainText('Iron Wake 2 · started 18:52');
    await expect(main).toContainText('41');
    await expect(main).toContainText('182');
    await expect(page.locator('.am2 .r').filter({ hasText: 'Jarvis' })).toContainText('24');
    await expect.poll(() => hubs.connected('resources')).toBe(true);
    hubs.send('resources', 'ReceiveRunningServers', [{ ...runningServers[0], fps: 33, aiCount: 190 }]);
    await expect(main).toContainText('33');
    await expect(main).toContainText('190');
});

test('A sample from the resources hub replaces the latest reading and clears its alerts', async ({ page }) => {
    const { hubs } = await resources()(page);
    await page.goto('/admin/resources');
    await expect(page.locator('.hb')).toContainText('2 alerts');
    await expect.poll(() => hubs.connected('resources')).toBe(true);
    hubs.send('resources', 'ReceiveResourceSample', nextSample);
    await expect(page.locator('.hb')).toContainText('No alerts');
    await expect(page.locator('.hb')).toContainText('Updated 20:15:06');
});

test('Services and top processes tabs sort by column', async ({ page }) => {
    await resources(quietLive)(page);
    await page.goto('/admin/resources');
    const table = page.locator('.pn.tp table');
    await expect(table.locator('tbody tr').first()).toContainText('uksf-games');
    await expect(table.locator('tbody tr').first()).toContainText('31% of 8 vCPU');
    await page.getByRole('button', { name: /Top processes/ }).click();
    await expect(table.locator('tbody tr').first()).toContainText('qemu-system-x86');
    await expect(table.locator('tbody tr')).not.toContainText(['rvMain']);
    await table.getByRole('button', { name: 'Memory' }).click();
    await expect(table.locator('tbody tr').first()).toContainText('qemu-system-x86');
    await table.getByRole('button', { name: 'Memory' }).click();
    await expect(table.locator('tbody tr').first()).toContainText('caddy');
});

test('Live waits for the first sample', async ({ page }) => {
    await resources(waitingLive)(page);
    await page.goto('/admin/resources');
    await expect(page.getByText('Waiting for the first sample…')).toBeVisible();
});

test('Live says when the host cannot be monitored', async ({ page }) => {
    await resources(unsupportedLive)(page);
    await page.goto('/admin/resources');
    await expect(page.getByText('Resource monitoring runs only on the Linux host')).toBeVisible();
});

test('Live that fails to load shows the failed state and retries', async ({ page }) => {
    let fail = true;
    const { recorder } = await resources(() => fail ? apiError('Monitor offline', 500) : resourcesLive)(page);
    await page.goto('/admin/resources');
    await expect(page.getByText('Resources did not load')).toBeVisible();
    fail = false;
    await page.getByRole('button', { name: /Try again|Retry/ }).click();
    await expect(page.locator('.hb')).toContainText('2 alerts');
    expect(recorder.find('GET', '/resources/live').length).toBeGreaterThan(1);
});

test('A range chip loads history and events for that range', async ({ page }) => {
    const { recorder } = await resources()(page);
    await page.clock.setFixedTime(new Date('2026-12-12T23:00:00Z'));
    await page.goto('/admin/resources');
    await page.getByRole('button', { name: 'Last 4 h' }).click();
    await expect(page.getByRole('button', { name: 'Last 4 h' })).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => recorder.last('GET', '/resources/history')?.query).toEqual({ from: '2026-12-12T19:00:00.000Z', to: '2026-12-12T23:00:00.000Z' });
    expect(recorder.last('GET', '/resources/events')?.query).toEqual({ from: '2026-12-12T19:00:00.000Z', to: '2026-12-12T23:00:00.000Z' });
    await expect(page.locator('.lane .row:not(.lc)')).toHaveCount(2);
    await expect(page.locator('.p1body .rc')).toHaveCount(10);
    await expect(page.locator('.p1body > .rs > .mu').first()).toContainText('1 red');
});

test('Picking a recorded op shows its range, lifecycle and charts; clicking a chart opens that moment', async ({ page }) => {
    const { recorder } = await resources()(page);
    await page.goto('/admin/resources');
    await page.getByRole('combobox', { name: 'Recorded run' }).click();
    await page.getByRole('option', { name: 'Op · 12 Dec, 18:52' }).click();
    await expect.poll(() => recorder.last('GET', '/resources/history')?.query).toEqual({ from: '2026-12-12T18:52:00.000Z', to: '2026-12-12T22:58:00.000Z' });
    await expect(page.getByRole('button', { name: 'Live' })).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('.lane .row.lc .ll')).toHaveText(['Op started', 'Op stopped']);
    const chart = page.locator('.rc2').first();
    const box = (await chart.boundingBox())!;
    await chart.click({ position: { x: box.width / 2, y: 40 } });
    await expect.poll(() => recorder.last('GET', '/resources/sample')?.query.at).toMatch(/^2026-12-12T20:/);
    const moment = page.getByRole('region', { name: 'Selected moment' });
    await expect(moment).toContainText('At 12 Dec, 20:42:00');
    await expect(moment).toContainText('1 alert active');
    await expect(moment.locator('tr.red')).toContainText('Jarvis');
    await moment.getByRole('button', { name: 'Close' }).click();
    await expect(moment).toHaveCount(0);
});

test('Clicking an alert zooms to it with five minutes either side', async ({ page }) => {
    const { recorder } = await resources()(page);
    await page.goto('/admin/resources');
    await page.getByRole('combobox', { name: 'Recorded run' }).click();
    await page.getByRole('option', { name: 'Op · 12 Dec, 18:52' }).click();
    await page.getByRole('button', { name: /^Jarvis: Arma server overloaded/ }).click();
    await expect.poll(() => recorder.last('GET', '/resources/history')?.query).toEqual({ from: '2026-12-12T20:35:00.000Z', to: '2026-12-12T20:50:00.000Z' });
    await expect(page.getByRole('button', { name: /date_range/ })).toContainText('12 Dec, 20:35 – 12 Dec, 20:50');
});

test('A custom range opens from its button, validates and loads; Escape closes it', async ({ page }) => {
    const { recorder } = await resources(resourcesLive, emptyHistory)(page);
    await page.goto('/admin/resources');
    await page.getByRole('button', { name: 'Custom range' }).click();
    const dialog = page.getByRole('dialog', { name: 'Custom range' });
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await page.getByRole('button', { name: 'Custom range' }).click();
    await dialog.getByLabel('From').fill('2026-12-01T10:00');
    await dialog.getByLabel('To').fill('2026-12-01T09:00');
    await expect(dialog.getByRole('button', { name: 'Show' })).toBeDisabled();
    await dialog.getByLabel('To').fill('2026-12-01T12:00');
    await dialog.getByRole('button', { name: 'Show' }).click();
    await expect.poll(() => recorder.last('GET', '/resources/history')?.query.from).toBeTruthy();
    const sent = recorder.last('GET', '/resources/history')!.query;
    expect(Date.parse(sent.to) - Date.parse(sent.from)).toBe(2 * 3600 * 1000);
    await expect(page.getByText('No samples in this range')).toBeVisible();
});

test('A custom range of 31 days is accepted and 32 days is rejected', async ({ page }) => {
    const { recorder } = await resources(resourcesLive, emptyHistory)(page);
    await page.goto('/admin/resources');
    await page.getByRole('button', { name: 'Custom range' }).click();
    const dialog = page.getByRole('dialog', { name: 'Custom range' });
    await dialog.getByLabel('From').fill('2026-12-01T10:00');
    await dialog.getByLabel('To').fill('2027-01-02T10:00');
    await expect(dialog.getByRole('alert')).toContainText('31 days');
    await expect(dialog.getByRole('button', { name: 'Show' })).toBeDisabled();
    expect(recorder.find('GET', '/resources/history')).toHaveLength(0);
    await dialog.getByLabel('To').fill('2027-01-01T10:00');
    await expect(dialog.getByRole('alert')).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Show' }).click();
    await expect.poll(() => recorder.last('GET', '/resources/history')?.query.from).toBeTruthy();
    const sent = recorder.last('GET', '/resources/history')!.query;
    expect(Date.parse(sent.to) - Date.parse(sent.from)).toBe(31 * 24 * 3600 * 1000);
});

test('A failed recorded-runs query can be retried without hiding Live', async ({ page }) => {
    let fail = true;
    const { recorder } = await adminApi(page, recorder => [
        route(recorder, 'get', '/resources/live', resourcesLive),
        route(recorder, 'get', '/resources/runs', () => fail ? apiError('Runs did not load', 500) : resourceRuns),
        route(recorder, 'get', '/resources/history', resourceHistory),
        route(recorder, 'get', '/resources/events', resourceEvents)
    ]);
    await page.goto('/admin/resources');
    await expect(page.locator('.hb')).toContainText('2 alerts');
    await expect(page.getByRole('alert')).toContainText('Runs did not load');
    await expect(page.getByRole('combobox', { name: 'Recorded run' })).toHaveCount(0);
    fail = false;
    await page.getByRole('button', { name: 'Try again' }).click();
    await page.getByRole('combobox', { name: 'Recorded run' }).click();
    await page.getByRole('option', { name: 'Op · 12 Dec, 18:52' }).click();
    await expect.poll(() => recorder.last('GET', '/resources/history')?.query.from).toBe('2026-12-12T18:52:00.000Z');
});

test('Returning to Live loads samples that arrived while history was open', async ({ page }) => {
    let live: typeof resourcesLive = resourcesLive;
    const { recorder } = await resources(() => live)(page);
    await page.goto('/admin/resources');
    await expect(page.locator('.hb')).toContainText('Updated 20:14:56');
    await page.getByRole('button', { name: 'Last 1 h' }).click();
    live = { ...resourcesLive, samples: [...resourcesLive.samples, nextSample], latest: nextSample };
    const before = recorder.find('GET', '/resources/live').length;
    await page.getByRole('button', { name: 'Live', exact: true }).click();
    await expect.poll(() => recorder.find('GET', '/resources/live').length).toBeGreaterThan(before);
    await expect(page.locator('.hb')).toContainText('Updated 20:15:06');
});

test('Resources on a phone shows the chips, run picker and stacked live view', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 900 });
    await resources()(page);
    await page.goto('/admin/resources');
    await expect(page.locator('.pal')).toContainText('2 alerts');
    await expect(page.locator('.psv')).toHaveCount(3);
    await expect(page.locator('.p2x .pn')).toHaveCount(4);
    await page.getByRole('combobox', { name: 'Recorded run' }).click();
    await page.getByRole('option', { name: 'Op · 12 Dec, 18:52' }).click();
    await expect(page.getByText('Dashed gold lines mark server and mission changes')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});
