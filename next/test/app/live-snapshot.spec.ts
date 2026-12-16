import { expect, test } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { adminApi, route } from './admin/admin-mocks';
import { adminHandlers } from './admin/admin-handlers';
import { resourcesLive, runningServers } from './admin/resource-fixtures';
import { apiUrl } from './mock-api';
import { devBuilds, summary } from './modpack/fixtures';
import { mockModpack } from './modpack/mock-modpack';

test('a delayed initial Resources snapshot retains the live sample and its FPS', async ({ page }) => {
    const gate = Promise.withResolvers<void>();
    const { hubs, recorder } = await adminApi(page, calls => [route(calls, 'get', '/resources/live', async () => {
        await gate.promise;
        return resourcesLive;
    }), ...adminHandlers(calls)]);
    await page.goto('/admin/resources');
    await expect.poll(() => hubs.connected('resources') && recorder.find('GET', '/resources/live').length > 0).toBe(true);
    const at = new Date(Date.parse(resourcesLive.latest.at) + 10000).toISOString();
    hubs.send('resources', 'ReceiveResourceSample', { ...resourcesLive.latest, at });
    hubs.send('resources', 'ReceiveRunningServers', [{ ...runningServers[0], fps: 37 }]);
    gate.resolve();
    await expect(page.locator('.hb')).toContainText(`Updated ${at.slice(11, 19)}`);
    const chart = page.locator('.rc').filter({ hasText: 'Server FPS' });
    await chart.getByRole('slider').focus();
    await page.keyboard.press('ArrowRight');
    await expect(chart.locator('.tt')).toContainText('Main 37');
});

for (const timing of ['before', 'after']) test(`build log keeps a step received ${timing} the initial response`, async ({ page }) => {
    const gate = Promise.withResolvers<void>();
    const build = devBuilds()[0];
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
    const log = page.getByRole('log', { name: 'Build UKSF output' });
    if (timing === 'after') {
        gate.resolve();
        await expect(log).toContainText('INFO Built uksf_ui.pbo');
    }
    const step = build.steps[6];
    hubs.send('modpack', 'ReceiveBuildStep', { ...step, logs: [...step.logs, { text: 'INFO Packaging complete', colour: 'inherit' }] });
    gate.resolve();
    await expect(log).toContainText('INFO Packaging complete');
});

test('a reconnect list keeps the requested rebuild and restores missed builds', async ({ page }) => {
    const gate = Promise.withResolvers<void>();
    let reconnect = false;
    let waiting = false;
    const builds = devBuilds().map(summary);
    const { hubs } = await mockModpack(page, 'admin', () => undefined, [
        http.get(`${apiUrl}/modpack/builds`, async () => {
            if (!reconnect) return HttpResponse.json(builds);
            waiting = true;
            await gate.promise;
            return HttpResponse.json([{ ...builds[0], id: 'missed', buildNumber: 969 }, ...builds]);
        }),
        http.post(`${apiUrl}/modpack/builds/:id/rebuild`, () => HttpResponse.json({ id: 'requested' }))
    ]);
    await page.goto('/modpack/builds-dev?build=build-963');
    await expect(page.getByRole('button', { name: 'Rebuild' })).toBeVisible();
    await expect.poll(() => hubs.connected('modpack')).toBe(true);
    reconnect = true;
    hubs.drop('modpack');
    await expect.poll(() => waiting, { timeout: 15000 }).toBe(true);
    await page.getByRole('button', { name: 'Rebuild' }).click();
    hubs.send('modpack', 'ReceiveBuild', { ...builds[1], id: 'requested', isRebuild: true, buildNumber: 970 });
    await expect(page).toHaveURL(/build=requested/);
    gate.resolve();
    const list = page.getByRole('navigation', { name: 'Dev builds' });
    await expect(list).toContainText('#969');
    await expect(list).toContainText('#970');
    await expect(page).toHaveURL(/build=requested/);
});
