import { expect, test, type Page } from '@playwright/test';
import { adminApi, route } from './admin/admin-mocks';
import { adminHandlers } from './admin/admin-handlers';
import { resourcesLive, runningServers } from './admin/resource-fixtures';

const fpsCell = (page: Page, name: string) => page.locator('.am2 .r:not(.hd)').filter({ hasText: name }).locator(':scope > span').nth(2);

const reading = (fps: number, jarvis: number, ai: number, revision: number) => ({
    ...runningServers[0], fps, aiCount: ai, headless: [{ name: 'Jarvis', fps: jarvis }, { name: 'Friday', fps: 47 }], serversRevision: revision
});

async function pointAt(page: Page, back: number) {
    const chart = page.locator('.rc').filter({ hasText: 'Server FPS' });
    await chart.getByRole('slider').focus();
    await page.keyboard.press('ArrowRight');
    for (let step = 0; step < back; step++) await page.keyboard.press('ArrowLeft');
    return chart.locator('.tt');
}

test('an unpaired reading after reconnect is not plotted on the sample seen before the drop', async ({ page }) => {
    const sampleA = resourcesLive.latest;
    const sampleB = { ...sampleA, at: new Date(Date.parse(sampleA.at) + 10000).toISOString() };
    const liveA = { ...resourcesLive, serversRevision: 4, servers: [reading(41, 24, 182, 4)], serversSampleAt: sampleA.at };
    const liveB = { ...liveA, samples: [...resourcesLive.samples, sampleB], latest: sampleB, servers: [reading(50, 33, 200, 8)], serversRevision: 8, serversSampleAt: sampleB.at };
    const gate = Promise.withResolvers<void>();
    let calls = 0;
    const { hubs, recorder } = await adminApi(page, callsRecorder => [route(callsRecorder, 'get', '/resources/live', async () => {
        calls += 1;
        if (calls === 1) return liveA;
        await gate.promise;
        return liveB;
    }), ...adminHandlers(callsRecorder)]);
    await page.goto('/admin/resources');
    await expect.poll(() => hubs.connected('resources') && recorder.find('GET', '/resources/live').length > 0).toBe(true);
    await expect(fpsCell(page, 'Main')).toHaveText('41');
    hubs.send('resources', 'ReceiveResourceSample', sampleA);
    hubs.drop('resources');
    await expect.poll(() => recorder.find('GET', '/resources/live').length >= 2, { timeout: 15000 }).toBe(true);
    hubs.send('resources', 'ReceiveRunningServers', [reading(19, 9, 1, 9)], 9);
    await expect(fpsCell(page, 'Main')).toHaveText('19');
    gate.resolve();
    await expect(fpsCell(page, 'Main')).toHaveText('19');
    const atA = await pointAt(page, 1);
    await expect(atA).toContainText('Main 41');
    await expect(atA).not.toContainText('Main 19');
});

test('a reading taken before the latest sample is not plotted at that sample', async ({ page }) => {
    const advanced = { ...resourcesLive.latest, at: new Date(Date.parse(resourcesLive.latest.at) + 10000).toISOString() };
    const live = {
        ...resourcesLive,
        samples: [...resourcesLive.samples, advanced],
        latest: advanced,
        servers: [reading(41, 24, 182, 4)],
        serversRevision: 4,
        serversSampleAt: null
    };
    await adminApi(page, recorder => [route(recorder, 'get', '/resources/live', live), ...adminHandlers(recorder)]);
    await page.goto('/admin/resources');
    await expect(fpsCell(page, 'Main')).toHaveText('41');
    await expect(page.locator('.rc').filter({ hasText: 'Server FPS' })).toHaveCount(0);
});
