import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl } from '../mock-api';
import { now } from './fixtures';
import { mockModpack } from './mock-modpack';

test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(now);
    await page.setViewportSize({ width: 1440, height: 1000 });
});

function heldReply(id: string) {
    let release: () => void = () => undefined;
    const done = new Promise<void>(resolve => { release = resolve; });
    return { release, reply: async () => { await done; return HttpResponse.json({ id }); } };
}

async function startNewBuild(page: Page) {
    await page.getByRole('button', { name: 'New build' }).click();
    const dialog = page.getByRole('dialog', { name: 'New build' });
    await dialog.getByRole('combobox', { name: 'Branch' }).click();
    await page.getByRole('option', { name: 'feat/typhoon-damage' }).click();
    await dialog.getByRole('button', { name: 'Run' }).click();
}

test('New build selects the returned id even when a competing build event arrives first', async ({ page }) => {
    const held = heldReply('build-requested');
    const { hubs, data } = await mockModpack(page, 'admin', () => undefined, [http.post(`${apiUrl}/modpack/newbuild`, () => held.reply())]);
    await page.goto('/modpack/builds-dev');
    await expect.poll(() => hubs.connected('modpack')).toBe(true);
    await startNewBuild(page);
    const commit = { ...data.devBuilds[0].commit, branch: 'feat/typhoon-damage', message: 'same branch' };
    hubs.send('modpack', 'ReceiveBuild', { ...data.devBuilds[0], id: 'build-competing', buildNumber: 967, commit, steps: [] });
    await expect(page.getByRole('navigation', { name: 'Dev builds' })).toContainText('#967');
    held.release();
    await expect(page.getByRole('dialog', { name: 'New build' })).toHaveCount(0);
    await expect(page).not.toHaveURL(/build=build-competing/);
    hubs.send('modpack', 'ReceiveBuild', { ...data.devBuilds[0], id: 'build-requested', buildNumber: 968, commit, steps: [] });
    await expect(page).toHaveURL(/build=build-requested/);
});

test('New build selects the returned id when its event arrived before the response', async ({ page }) => {
    const held = heldReply('build-requested');
    const { hubs, data } = await mockModpack(page, 'admin', () => undefined, [http.post(`${apiUrl}/modpack/newbuild`, () => held.reply())]);
    await page.goto('/modpack/builds-dev');
    await expect.poll(() => hubs.connected('modpack')).toBe(true);
    await startNewBuild(page);
    const commit = { ...data.devBuilds[0].commit, branch: 'feat/typhoon-damage', message: 'requested build' };
    hubs.send('modpack', 'ReceiveBuild', { ...data.devBuilds[0], id: 'build-requested', buildNumber: 967, commit, steps: [] });
    hubs.send('modpack', 'ReceiveBuild', { ...data.devBuilds[0], id: 'build-competing', buildNumber: 968, commit, steps: [] });
    await expect(page.getByRole('navigation', { name: 'Dev builds' })).toContainText('#968');
    held.release();
    await expect(page).toHaveURL(/build=build-requested/);
});

test('Rebuild selects the returned id even when a competing rebuild event arrives first', async ({ page }) => {
    const held = heldReply('build-rebuilt');
    const { hubs, data } = await mockModpack(page, 'admin', () => undefined, [http.post(`${apiUrl}/modpack/builds/:id/rebuild`, () => held.reply())]);
    await page.goto('/modpack/builds-dev?build=build-963');
    await expect.poll(() => hubs.connected('modpack')).toBe(true);
    await page.getByRole('button', { name: 'Rebuild' }).click();
    const rebuild = { ...data.devBuilds[1], isRebuild: true, running: true, finished: false, steps: [] };
    const commit = { ...data.devBuilds[1].commit, message: 'Rebuild of #963' };
    hubs.send('modpack', 'ReceiveBuild', { ...rebuild, id: 'build-competing', buildNumber: 969, commit });
    await expect(page.getByRole('navigation', { name: 'Dev builds' })).toContainText('#969');
    await expect(page).toHaveURL(/build=build-963/);
    held.release();
    hubs.send('modpack', 'ReceiveBuild', { ...rebuild, id: 'build-rebuilt', buildNumber: 970, commit: { ...commit, branch: 'feature' } });
    await expect(page).toHaveURL(/build=build-rebuilt/);
});

test('a release redeployment selects the returned id', async ({ page }) => {
    const { hubs, data, sent } = await mockModpack(page, 'admin', data => { data.rcBuilds = [data.rcBuilds[2]]; });
    const release = data.rcBuilds[0];
    await page.goto(`/modpack/builds-rc?version=${release.version}&build=${release.id}`);
    await expect.poll(() => hubs.connected('modpack')).toBe(true);
    await page.getByRole('button', { name: 'Rebuild' }).click();
    await expect.poll(() => sent.map(item => item.path)).toEqual([`/modpack/builds/${release.id}/rebuild`]);
    hubs.send('modpack', 'ReceiveReleaseCandidateBuild', { ...release, id: 'build-rebuilt', isRebuild: true, running: true, finished: false,
        commit: { ...release.commit, message: `Re-deployment of release ${release.version}` } });
    await expect(page).toHaveURL(/build=build-rebuilt/);
});
