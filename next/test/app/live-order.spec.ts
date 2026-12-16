import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { adminApi, route } from './admin/admin-mocks';
import { adminHandlers } from './admin/admin-handlers';
import { resourcesLive, runningServers } from './admin/resource-fixtures';
import { apiUrl } from './mock-api';
import { devBuilds } from './modpack/fixtures';
import { mockModpack } from './modpack/mock-modpack';

const fpsCell = (page: Page, name: string) => page.locator('.am2 .r:not(.hd)').filter({ hasText: name }).locator(':scope > span').nth(2);
const aiCell = (page: Page, name: string) => page.locator('.am2 .r:not(.hd)').filter({ hasText: name }).locator(':scope > span').nth(3);

const reading = (fps: number, jarvis: number, ai: number, revision: number) => ({
    ...runningServers[0], fps, aiCount: ai, headless: [{ name: 'Jarvis', fps: jarvis }, { name: 'Friday', fps: 47 }], serversRevision: revision
});

async function gatedLive(page: Page, live: unknown) {
    const gate = Promise.withResolvers<void>();
    const { hubs, recorder } = await adminApi(page, calls => [route(calls, 'get', '/resources/live', async () => {
        await gate.promise;
        return live;
    }), ...adminHandlers(calls)]);
    await page.goto('/admin/resources');
    await expect.poll(() => hubs.connected('resources') && recorder.find('GET', '/resources/live').length > 0).toBe(true);
    return { hubs, gate };
}

async function latestFps(page: Page) {
    const chart = page.locator('.rc').filter({ hasText: 'Server FPS' });
    await chart.getByRole('slider').focus();
    await page.keyboard.press('ArrowRight');
    return chart.locator('.tt');
}

test('a same-sample older hub reading cannot replace the newer snapshot FPS', async ({ page }) => {
    const live = { ...resourcesLive, serversRevision: 4, servers: [reading(41, 24, 182, 4)] };
    const { hubs, gate } = await gatedLive(page, live);
    hubs.send('resources', 'ReceiveResourceSample', resourcesLive.latest);
    hubs.send('resources', 'ReceiveRunningServers', [reading(19, 9, 1, 1)], 1);
    gate.resolve();
    await expect(fpsCell(page, 'Main')).toHaveText('41');
    await expect(fpsCell(page, 'Jarvis')).toHaveText('24');
    await expect(aiCell(page, 'Main')).toHaveText('182');
    const tip = await latestFps(page);
    await expect(tip).toContainText('Main 41');
    await expect(tip).toContainText('Jarvis 24');
    await expect(tip).not.toContainText('Main 19');
    await expect(tip).not.toContainText('Jarvis 9');
});

test('an unpaired older server publication neither replaces FPS nor stamps the current sample', async ({ page }) => {
    const live = { ...resourcesLive, serversRevision: 4, servers: [reading(41, 24, 182, 4)] };
    const { hubs, gate } = await gatedLive(page, live);
    hubs.send('resources', 'ReceiveRunningServers', [reading(19, 9, 1, 1)], 1);
    gate.resolve();
    await expect(fpsCell(page, 'Main')).toHaveText('41');
    await expect(fpsCell(page, 'Jarvis')).toHaveText('24');
    const tip = await latestFps(page);
    await expect(tip).toContainText('Main 41');
    await expect(tip).toContainText('Jarvis 24');
    await expect(tip).not.toContainText('Main 19');
    await expect(tip).not.toContainText('Jarvis 9');
});

test('a newer same-sample hub reading replaces the snapshot tail in the table and chart', async ({ page }) => {
    const live = { ...resourcesLive, serversRevision: 4, servers: [reading(41, 24, 182, 4)] };
    const { hubs, gate } = await gatedLive(page, live);
    hubs.send('resources', 'ReceiveResourceSample', resourcesLive.latest);
    hubs.send('resources', 'ReceiveRunningServers', [reading(37, 30, 190, 9)], 9, resourcesLive.latest.at);
    gate.resolve();
    await expect(fpsCell(page, 'Main')).toHaveText('37');
    await expect(fpsCell(page, 'Jarvis')).toHaveText('30');
    await expect(aiCell(page, 'Main')).toHaveText('190');
    const tip = await latestFps(page);
    await expect(tip).toContainText('Main 37');
    await expect(tip).toContainText('Jarvis 30');
});

test('a newer reading paired with a stale sample updates the table but not the current chart point', async ({ page }) => {
    const live = { ...resourcesLive, serversRevision: 4, servers: [reading(41, 24, 182, 4)] };
    const { hubs, gate } = await gatedLive(page, live);
    gate.resolve();
    await expect(fpsCell(page, 'Main')).toHaveText('41');
    const staleAt = new Date(Date.parse(resourcesLive.latest.at) - 10000).toISOString();
    hubs.send('resources', 'ReceiveResourceSample', { ...resourcesLive.latest, at: staleAt });
    hubs.send('resources', 'ReceiveRunningServers', [reading(50, 33, 200, 9)], 9);
    await expect(fpsCell(page, 'Main')).toHaveText('50');
    await expect(fpsCell(page, 'Jarvis')).toHaveText('33');
    const tip = await latestFps(page);
    await expect(tip).toContainText('Main 41');
    await expect(tip).toContainText('Jarvis 24');
    await expect(tip).not.toContainText('Main 50');
    await expect(tip).not.toContainText('Jarvis 33');
});

test('a newer unpaired server publication updates the table but not the current sample', async ({ page }) => {
    const live = { ...resourcesLive, serversRevision: 4, servers: [reading(41, 24, 182, 4)] };
    const { hubs, gate } = await gatedLive(page, live);
    gate.resolve();
    await expect(fpsCell(page, 'Main')).toHaveText('41');
    hubs.send('resources', 'ReceiveRunningServers', [reading(50, 33, 200, 9)], 9);
    await expect(fpsCell(page, 'Main')).toHaveText('50');
    await expect(fpsCell(page, 'Jarvis')).toHaveText('33');
    const tip = await latestFps(page);
    await expect(tip).toContainText('Main 41');
    await expect(tip).toContainText('Jarvis 24');
    await expect(tip).not.toContainText('Main 50');
    await expect(tip).not.toContainText('Jarvis 33');
});

const line = (text: string) => ({ text, colour: 'inherit' });

function stepWith(logs: { text: string; colour: string }[], revision: number) {
    const build = devBuilds()[0];
    const step = { ...build.steps[6], logs, revision };
    return { build: { ...build, steps: build.steps.map(item => item.index === step.index ? step : item) }, step };
}

async function gatedLog(page: Page, build: ReturnType<typeof devBuilds>[number]) {
    const gate = Promise.withResolvers<void>();
    let waiting = false;
    const { hubs } = await mockModpack(page, 'admin', () => undefined, [
        http.get(`${apiUrl}/modpack/builds/${build.id}`, async () => {
            waiting = true;
            await gate.promise;
            return HttpResponse.json(build);
        })
    ]);
    await page.goto(`/modpack/builds-dev?build=${build.id}&log=true`);
    await expect.poll(() => waiting && hubs.negotiated.filter(name => name === 'modpack').length >= 2).toBe(true);
    return { hubs, gate, log: page.getByRole('log', { name: 'Build UKSF output' }) };
}

test('an older same-length inline update cannot replace the snapshot tail', async ({ page }) => {
    const { build, step } = stepWith([...devBuilds()[0].steps[6].logs.slice(0, -1), line('inline 2/10')], 6);
    const { hubs, gate, log } = await gatedLog(page, build);
    hubs.send('modpack', 'ReceiveBuildStep', { ...step, revision: 4, logs: [...step.logs.slice(0, -1), line('inline 1/10')] });
    gate.resolve();
    await expect(log).toContainText('inline 2/10');
    await expect(log).not.toContainText('inline 1/10');
});

test('a shorter update with a different inline tail cannot drop the appended line', async ({ page }) => {
    const kept = devBuilds()[0].steps[6].logs;
    const { build, step } = stepWith([...kept.slice(0, -1), line('inline 2/10'), line('appended after inline')], 6);
    const { hubs, gate, log } = await gatedLog(page, build);
    hubs.send('modpack', 'ReceiveBuildStep', { ...step, revision: 3, logs: [...kept.slice(0, -2), line('inline 1/10')] });
    gate.resolve();
    await expect(log).toContainText('appended after inline');
    await expect(log).toContainText('inline 2/10');
    await expect(log).not.toContainText('inline 1/10');
});

test('a newer shorter revision replaces the snapshot tail', async ({ page }) => {
    const kept = devBuilds()[0].steps[6].logs;
    const { build, step } = stepWith([...kept, line('appended after inline')], 6);
    const { hubs, gate, log } = await gatedLog(page, build);
    hubs.send('modpack', 'ReceiveBuildStep', { ...step, revision: 8, logs: kept });
    gate.resolve();
    await expect(log).not.toContainText('appended after inline');
    await expect(log).toContainText(kept[kept.length - 1].text.trim());
});

test('a newer same-length inline update replaces the old tail', async ({ page }) => {
    const { build, step } = stepWith([...devBuilds()[0].steps[6].logs.slice(0, -1), line('inline 2/10')], 6);
    const { hubs, gate, log } = await gatedLog(page, build);
    hubs.send('modpack', 'ReceiveBuildStep', { ...step, revision: 7, logs: [...step.logs.slice(0, -1), line('inline 3/10')] });
    gate.resolve();
    await expect(log).toContainText('inline 3/10');
    await expect(log).not.toContainText('inline 2/10');
});
