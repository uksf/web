import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { adminApi, route } from './admin/admin-mocks';
import { adminHandlers } from './admin/admin-handlers';
import { resourcesLive, runningServers } from './admin/resource-fixtures';
import { apiUrl } from './mock-api';
import { devBuilds, rcBuilds, summary } from './modpack/fixtures';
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
    hubs.send('resources', 'ReceiveRunningServers', [{ ...runningServers[0], fps: 37 }], undefined, at);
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

const fpsCell = (page: Page, name: string) => page.locator('.am2 .r:not(.hd)').filter({ hasText: name }).locator(':scope > span').nth(2);

test('an older resource packet cannot replace current FPS or stamp it at the newer time', async ({ page }) => {
    const gate = Promise.withResolvers<void>();
    const { hubs, recorder } = await adminApi(page, calls => [route(calls, 'get', '/resources/live', async () => {
        await gate.promise;
        return { ...resourcesLive, serversRevision: 4 };
    }), ...adminHandlers(calls)]);
    await page.goto('/admin/resources');
    await expect.poll(() => hubs.connected('resources') && recorder.find('GET', '/resources/live').length > 0).toBe(true);
    const at = new Date(Date.parse(resourcesLive.latest.at) - 10000).toISOString();
    hubs.send('resources', 'ReceiveResourceSample', { ...resourcesLive.latest, at });
    hubs.send('resources', 'ReceiveRunningServers', [{ ...runningServers[0], fps: 12 }], 3, at);
    gate.resolve();
    await expect(page.locator('.hb')).toContainText(`Updated ${resourcesLive.latest.at.slice(11, 19)}`);
    await expect(fpsCell(page, 'Main')).toHaveText('41');
    const chart = page.locator('.rc').filter({ hasText: 'Server FPS' });
    await chart.getByRole('slider').focus();
    await page.keyboard.press('ArrowRight');
    await expect(chart.locator('.tt')).toContainText('Main 41');
    await expect(chart.locator('.tt')).not.toContainText('Main 12');
});

test('a resource packet at the snapshot time still records its own FPS', async ({ page }) => {
    const gate = Promise.withResolvers<void>();
    const { hubs, recorder } = await adminApi(page, calls => [route(calls, 'get', '/resources/live', async () => {
        await gate.promise;
        return resourcesLive;
    }), ...adminHandlers(calls)]);
    await page.goto('/admin/resources');
    await expect.poll(() => hubs.connected('resources') && recorder.find('GET', '/resources/live').length > 0).toBe(true);
    hubs.send('resources', 'ReceiveResourceSample', resourcesLive.latest);
    hubs.send('resources', 'ReceiveRunningServers', [{ ...runningServers[0], fps: 19 }], undefined, resourcesLive.latest.at);
    gate.resolve();
    await expect(fpsCell(page, 'Main')).toHaveText('19');
    const chart = page.locator('.rc').filter({ hasText: 'Server FPS' });
    await chart.getByRole('slider').focus();
    await page.keyboard.press('ArrowRight');
    await expect(chart.locator('.tt')).toContainText('Main 19');
});

test('an older summary cannot revert a finished dev build', async ({ page }) => {
    const gate = Promise.withResolvers<void>();
    let waiting = false;
    const builds = devBuilds().map(summary);
    const finished = builds.find(build => build.id === 'build-963');
    const { hubs } = await mockModpack(page, 'admin', () => undefined, [
        http.get(`${apiUrl}/modpack/builds`, async () => {
            waiting = true;
            await gate.promise;
            return HttpResponse.json(builds);
        })
    ]);
    await page.goto('/modpack/builds-dev?build=build-963');
    await expect.poll(() => waiting && hubs.connected('modpack')).toBe(true);
    hubs.send('modpack', 'ReceiveBuild', { ...finished, running: true, finished: false, buildResult: 0, endTime: '0001-01-01T00:00:00Z' });
    gate.resolve();
    const row = page.getByRole('navigation', { name: 'Dev builds' }).getByRole('link', { name: /#963/ });
    await expect(row).toContainText('Success');
    await expect(row).not.toContainText('Running');
});

test('a finished dev publication still replaces a running snapshot', async ({ page }) => {
    const gate = Promise.withResolvers<void>();
    let waiting = false;
    const builds = devBuilds().map(summary);
    const running = builds.find(build => build.id === 'build-964');
    const { hubs } = await mockModpack(page, 'admin', () => undefined, [
        http.get(`${apiUrl}/modpack/builds`, async () => {
            waiting = true;
            await gate.promise;
            return HttpResponse.json(builds);
        })
    ]);
    await page.goto('/modpack/builds-dev?build=build-964');
    await expect.poll(() => waiting && hubs.connected('modpack')).toBe(true);
    hubs.send('modpack', 'ReceiveBuild', { ...running, running: false, finished: true, buildResult: 1, endTime: '2026-10-27T14:08:00Z' });
    gate.resolve();
    const row = page.getByRole('navigation', { name: 'Dev builds' }).getByRole('link', { name: /#964/ });
    await expect(row).toContainText('Success');
    await expect(row).not.toContainText('Running');
});

test('an older summary cannot revert a finished release candidate', async ({ page }) => {
    const gate = Promise.withResolvers<void>();
    let waiting = false;
    const builds = rcBuilds().map(summary);
    const finished = builds.find(build => build.id === 'build-1-rc3');
    const { hubs } = await mockModpack(page, 'admin', () => undefined, [
        http.get(`${apiUrl}/modpack/rcs`, async () => {
            waiting = true;
            await gate.promise;
            return HttpResponse.json(builds);
        })
    ]);
    await page.goto('/modpack/builds-rc?version=5.24.2&build=build-1-rc3');
    await expect.poll(() => waiting && hubs.connected('modpack')).toBe(true);
    hubs.send('modpack', 'ReceiveReleaseCandidateBuild', { ...finished, running: true, finished: false, buildResult: 0, endTime: '0001-01-01T00:00:00Z' });
    gate.resolve();
    await expect(page.locator('.mbh .st')).toContainText('Success');
    await expect(page.locator('.mbh .st')).not.toContainText('Running');
});

test('an older step cannot remove a line already present in the log snapshot', async ({ page }) => {
    const gate = Promise.withResolvers<void>();
    const build = devBuilds()[0];
    const step = build.steps[6];
    const kept = step.logs[step.logs.length - 1].text.trim();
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
    hubs.send('modpack', 'ReceiveBuildStep', { ...step, logs: step.logs.slice(0, -1), running: true, finished: false, buildResult: 0, endTime: '0001-01-01T00:00:00Z' });
    gate.resolve();
    const log = page.getByRole('log', { name: 'Build UKSF output' });
    await expect(log).toContainText(kept);
});
