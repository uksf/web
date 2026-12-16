import { expect, test } from '@playwright/test';
import { resourcesLive, runningServers } from './resource-fixtures';
import { adminApi, route } from './admin-mocks';
import { adminHandlers } from './admin-handlers';

test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 1440, height: 1000 }); });

const instance = (series: string, label: string, role: 'server' | 'hc', managed: boolean, run: string) => ({
    series, label, run, managed, role, pid: 1, started: '2026-12-12T18:56:00Z', cpu: 100, rssMiB: 1000,
    mainThread: 40, busiestOther: null, busiestOtherName: null, players: role === 'server' ? 10 : null, state: 'running'
});

test('unmanaged and unmatched instances do not inherit another server reading', async ({ page }) => {
    const base = resourcesLive.samples[resourcesLive.samples.length - 1];
    const arma = [
        instance('gs:1', 'Main', 'server', true, 'op'),
        instance('gs:1:hc1', 'Jarvis', 'hc', true, 'op'),
        instance('/other:Main', 'Main', 'server', false, '/other'),
        instance('gs:2:hc1', 'Jarvis', 'hc', true, 'op')
    ];
    const latest = { ...base, arma, alerts: [] };
    const live = { ...resourcesLive, samples: [latest], latest, servers: [{ ...runningServers[0], id: '1', headless: [{ name: 'Jarvis', fps: 24 }] }] };
    await adminApi(page, recorder => [route(recorder, 'get', '/resources/live', live), ...adminHandlers(recorder)]);
    await page.goto('/admin/resources');
    const managed = page.locator('.am2').filter({ hasText: 'Managed servers' });
    const rows = managed.locator('.r:not(.hd)');
    await expect(rows.filter({ hasText: 'Main' })).toContainText('41');
    await expect(rows.filter({ hasText: 'Main' })).toContainText('182');
    const clients = rows.filter({ hasText: 'Jarvis' });
    await expect(clients).toHaveCount(2);
    await expect(clients.nth(0)).toContainText('24');
    await expect(clients.nth(1)).toContainText('–');
    await expect(clients.nth(1)).not.toContainText('24');
    const other = page.locator('.am2').filter({ hasText: 'Untracked' });
    await expect(other).not.toContainText('41');
    await expect(other).not.toContainText('182');
    await expect(other).not.toContainText('Iron Wake');
});

test('FPS lines keep separate headless clients and do not carry a stale reading', async ({ page }) => {
    const servers = [
        { ...runningServers[0], id: '1', name: 'Main', fps: 41, headless: [{ name: 'Jarvis', fps: 24 }] },
        { id: '2', name: 'Dev', fps: 30, aiCount: 10, mission: null, startedAt: null, headless: [{ name: 'Jarvis', fps: 12 }] }
    ];
    let live = { ...resourcesLive, servers };
    const { hubs } = await adminApi(page, recorder => [route(recorder, 'get', '/resources/live', () => live), ...adminHandlers(recorder)]);
    await page.goto('/admin/resources');
    const fps = page.locator('.rc').filter({ hasText: 'Server FPS' });
    await expect(fps).toContainText('Live since this page opened');
    await expect(fps.locator('.rck span')).toHaveCount(4);
    const box = await fps.locator('.rc2').boundingBox();
    if (!box) throw new Error('FPS chart missing');
    await fps.locator('.rc2').hover({ position: { x: box.width - 1, y: 40 } });
    await expect(fps.locator('.tt')).toContainText('Jarvis 24');
    await expect(fps.locator('.tt')).toContainText('Jarvis 12');
    const next = { ...live.latest, at: '2026-12-12T20:15:06Z', alerts: [] };
    live = { ...live, samples: [...live.samples, next], latest: next };
    await expect.poll(() => hubs.connected('resources')).toBe(true);
    hubs.send('resources', 'ReceiveResourceSample', next);
    await expect(page.locator('.hb')).toContainText('Updated 20:15:06');
    const again = await fps.locator('.rc2').boundingBox();
    if (!again) throw new Error('FPS chart missing after sample');
    await fps.locator('.rc2').hover({ position: { x: again.width - 1, y: 40 } });
    await expect(fps.locator('.tt')).toContainText('Main –');
    await expect(fps.locator('.tt')).not.toContainText('Main 41');
    hubs.send('resources', 'ReceiveRunningServers', [{ ...servers[0], fps: 38 }, servers[1]], undefined, next.at);
    await fps.locator('.rc2').hover({ position: { x: again.width - 1, y: 40 } });
    await expect(fps.locator('.tt')).toContainText('Main 38');
});
