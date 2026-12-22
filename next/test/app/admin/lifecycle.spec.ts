import { expect, test, type Page } from '@playwright/test';
import { adminApi, apiError, route } from './admin-mocks';
import { adminHandlers } from './admin-handlers';
import { legacyServer, lifecycleNow, lifecycleServers, mainServer, sideOpsServer } from './lifecycle-fixtures';

async function open(page: Page, reply: () => unknown, width = 1440) {
    await page.setViewportSize({ width, height: 1000 });
    await page.clock.install({ time: new Date(lifecycleNow) });
    const mocked = await adminApi(page, recorder => [route(recorder, 'get', '/gameservers/lifecycle', reply as () => never), ...adminHandlers(recorder)]);
    await page.goto('/admin/lifecycle');
    return mocked;
}

const server = (page: Page, id: string) => page.locator(`[data-server="${id}"]`);

test('Each server shows its process, phase age, save and session', async ({ page }) => {
    await open(page, () => lifecycleServers);
    const main = server(page, 'main');
    await expect(main.locator('.lc-r')).toContainText('runningpid 18422, 2 HC');
    await expect(main.locator('.lc-r')).toContainText(/running, 12m \d+splay/);
    await expect(main.locator('.lc-r')).toContainText('saved, 17 Oct 2026, 14:11:03stored 17 Oct 2026, 14:11:02, this session');
    await expect(main.locator('.lc-r')).toContainText('kr_iron_wake_2started 17 Oct 2026, 14:11:08');
    await expect(main.locator('.lc-p')).toHaveText(['#1 serversealed4 segments, 12.4 MB17 Oct 2026, 14:18:41', '#2 hc1open2 segments, 1.8 MB17 Oct 2026, 14:20:03']);
    await expect(server(page, 'training')).toContainText('stoppedno process');
    await expect(server(page, 'training')).toContainText('Producersnone known');
});

test('A server whose stop has not moved for three minutes is marked stuck and one that has just moved is not', async ({ page }) => {
    const moved = { ...sideOpsServer, serverId: 'moved', phaseAt: '2026-10-17T13:21:00Z', status: { ...sideOpsServer.status, stopPhaseEnteredAt: '2026-10-17T13:21:00Z' } };
    const longRunning = { ...mainServer, serverId: 'long', phaseAt: '2026-10-17T09:00:00Z' };
    await open(page, () => [sideOpsServer, moved, longRunning]);
    await expect(server(page, 'side').locator('.lc-chip')).toHaveText('Stuck');
    await expect(server(page, 'side').locator('.lc-note')).toContainText(/Stop requested 17 Oct 2026, 14:17:02phase has not moved for 6m \d+s/);
    await expect(server(page, 'moved').locator('.lc-r')).toContainText('stopping');
    await expect(server(page, 'moved').locator('.lc-chip')).toHaveCount(0);
    await expect(server(page, 'long').locator('.lc-r')).toContainText('running, 4h 23m');
    await expect(server(page, 'long').locator('.lc-chip')).toHaveCount(0);
});

test('A stop is timed from its own request, not from the phase before it', async ({ page }) => {
    const stop = (serverId: string, stopRequestedAt: string, stopPhaseEnteredAt: string | null = null) => ({ ...mainServer, serverId, status: { ...mainServer.status, stopPhase: 1, stopRequestedAt, stopPhaseEnteredAt } });
    await open(page, () => [stop('fresh', '2026-10-17T13:23:00Z'), stop('old', '2026-10-17T13:19:00Z'), { ...stop('ahead', '2026-10-17T13:22:00Z', '2026-10-17T13:22:50Z'), goal: 'shutdown', phase: 'capture', phaseAt: '2026-10-17T13:22:30Z' }]);
    await expect(server(page, 'fresh').locator('.lc-r')).toContainText(/ending, \d+sshutdown/);
    await expect(server(page, 'fresh').locator('.lc-chip')).toHaveCount(0);
    await server(page, 'fresh').getByRole('button').click();
    await expect(server(page, 'fresh').locator('.lc-xr.ph')).toHaveText('play:running17 Oct 2026, 14:11:03');
    await expect(server(page, 'old').locator('.lc-chip')).toHaveText('Stuck');
    await expect(server(page, 'ahead').locator('.lc-r')).toContainText(/ending, \d+sshutdown/);
});

test('A slow refresh finishes under constant pushes, then one more picks up the last change', async ({ page }) => {
    let phase = 'running';
    let held: Promise<void> | undefined;
    let release = () => {};
    const { recorder, hubs } = await open(page, async () => { const reply = [{ ...mainServer, phase }]; await held; return reply; });
    await expect(server(page, 'main')).toBeVisible();
    await expect.poll(() => hubs.connected('servers')).toBe(true);
    const count = () => recorder.find('GET', '/gameservers/lifecycle').length;
    const before = count();
    const push = async () => { hubs.send('servers', 'ReceiveLifecycleChanged'); await page.waitForTimeout(100); await page.clock.runFor(1_100); };
    held = new Promise(resolve => { release = resolve; });
    phase = 'capture';
    await push();
    await expect.poll(count).toBe(before + 1);
    phase = 'seal';
    await push();
    await push();
    expect(count()).toBe(before + 1);
    held = undefined;
    release();
    await expect(server(page, 'main').locator('.lc-r')).toContainText('capture');
    await page.clock.runFor(1_100);
    await expect(server(page, 'main').locator('.lc-r')).toContainText('seal');
    expect(count()).toBe(before + 2);
});

test('Opening a server shows its run, phase history, departed producers and stray uploads', async ({ page }) => {
    await open(page, () => lifecycleServers);
    const side = server(page, 'side');
    const button = side.getByRole('button');
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await button.click();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await expect(side.locator('.lc-xr.run')).toHaveText('a4c91e20-7b33-4d18-9f02-6c8e1d44ab70');
    await expect(side.locator('.lc-xr.ph')).toHaveText(['play:running17 Oct 2026, 12:48:22', 'shutdown:ending17 Oct 2026, 14:16:40', 'shutdown:saving17 Oct 2026, 14:16:44', 'shutdown:stopping17 Oct 2026, 14:17:07current']);
    await expect(side.locator('.lc-xl')).toHaveText(['Run', 'Phase history', 'Producers', 'Departed', 'Uploads, not reported present']);
    await expect(side.locator('.lc-xr').filter({ hasText: '#3 hc2' })).toContainText('open2 segments, 3.4 MB');
    await expect(side.locator('.lc-xr').filter({ hasText: '#4 hc1' })).toContainText('not reported1 segment, 240.0 KB');
    await button.click();
    await expect(side.locator('.lc-detail')).toHaveCount(0);
});

test('A modpack that does not report its lifecycle says so', async ({ page }) => {
    await open(page, () => [legacyServer]);
    const dev = server(page, 'dev');
    await expect(dev.locator('.lc-r')).toContainText('not reportednot reported');
    await expect(dev).toContainText('Producers not reported by this modpack. Uploads, not reported present:');
    await expect(dev.locator('.lc-p')).toHaveText('#1 servernot reported2 segments, 4.1 MB17 Oct 2026, 14:19:58');
    await expect(dev).toContainText('Run and phase history: not reported');
});

test('The page refreshes every ten seconds and keeps the last report when a refresh fails', async ({ page }) => {
    let fail = false;
    const { recorder } = await open(page, () => fail ? apiError('Mongo is down', 400) : [mainServer]);
    await expect(server(page, 'main')).toBeVisible();
    const first = recorder.find('GET', '/gameservers/lifecycle').length;
    fail = true;
    await page.clock.runFor(10_500);
    await expect(page.getByRole('alert')).toContainText('Failed to load lifecycle');
    expect(recorder.find('GET', '/gameservers/lifecycle').length).toBeGreaterThan(first);
    await expect(server(page, 'main').locator('.lc-r')).toContainText('running');
    fail = false;
    await page.clock.runFor(10_500);
    await expect(page.getByRole('alert')).toHaveCount(0);
});

test('A burst of server pushes causes one refresh', async ({ page }) => {
    let phase = 'running';
    const { recorder, hubs } = await open(page, () => [{ ...mainServer, phase }]);
    await expect(server(page, 'main')).toBeVisible();
    await expect.poll(() => hubs.connected('servers')).toBe(true);
    const before = recorder.find('GET', '/gameservers/lifecycle').length;
    phase = 'capture';
    for (let index = 0; index < 5; index++) hubs.send('servers', 'ReceiveLifecycleChanged');
    await page.waitForTimeout(200);
    await page.clock.runFor(1_100);
    await expect(server(page, 'main').locator('.lc-r')).toContainText('capture');
    expect(recorder.find('GET', '/gameservers/lifecycle').length).toBe(before + 1);
});

test('A first load that fails offers a retry', async ({ page }) => {
    let fail = true;
    await open(page, () => fail ? apiError('Mongo is down', 400) : [mainServer]);
    await expect(page.getByRole('alert')).toContainText('Mongo is down');
    fail = false;
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(server(page, 'main')).toBeVisible();
});

for (const width of [375, 768, 1100]) {
    test(`At ${width}px each server is a card and nothing overflows the page`, async ({ page }) => {
        await open(page, () => lifecycleServers, width);
        const side = page.locator('.lc-card[data-server="side"]');
        await expect(side.locator('.lc-chip')).toHaveText('Stuck');
        await expect(side).toContainText('save failed17 Oct 2026, 14:16:48');
        await expect(side).toContainText('#2 hc1 · sealed · 3 segments, 9.1 MB');
        await expect(page.locator('.lc-card[data-server="training"]')).toContainText('none reportedstored 16 Oct 2026, 21:04:18, earlier session');
        const borders = await side.evaluate(card => { const style = getComputedStyle(card); return [style.borderTopWidth, style.borderRightWidth, style.borderBottomWidth, style.borderLeftWidth, style.borderLeftColor === style.borderTopColor]; });
        expect(borders).toEqual(['1px', '1px', '1px', '1px', true]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });
}
