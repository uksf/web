import { expect, test } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl } from '../mock-api';
import { devBuilds, now } from './fixtures';
import { mockModpack, type Sent } from './mock-modpack';

test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(now);
    await page.setViewportSize({ width: 1440, height: 1000 });
});

const refused = (error: string) => HttpResponse.json({ error, statusCode: 500, detailCode: 0, validation: { reports: [] } }, { status: 500 });

function deferred() {
    let release: () => void = () => undefined;
    const done = new Promise<void>(resolve => { release = resolve; });
    return { done, release };
}

function record(sent: Sent[], request: Request, body: unknown) {
    sent.push({ method: request.method, path: decodeURIComponent(new URL(request.url).pathname), body });
}

for (const width of [1440, 375]) {
    test(`a failed selected build shows the reason and retry restores the log at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        const gate = { fail: true, builds: devBuilds() };
        await mockModpack(page, 'member', data => { gate.builds = data.devBuilds; }, [
            http.get(`${apiUrl}/modpack/builds/:id`, ({ params }) => {
                if (gate.fail) return refused('Build log unavailable');
                const build = gate.builds.find(item => item.id === params.id);
                return build ? HttpResponse.json(build) : refused('Build not found');
            })
        ]);
        await page.goto('/modpack/builds-dev?build=build-963&log=true');
        const failed = page.getByRole('alert');
        await expect(failed).toContainText('This build did not load');
        await expect(failed).toContainText('Build log unavailable');
        await expect(page.getByText('Loading the log')).toHaveCount(0);
        gate.fail = false;
        await failed.getByRole('button', { name: 'Try again' }).click();
        await expect(page.getByRole('log', { name: 'Build Repo output' })).toContainText('INFO Built uksf_weapons.pbo');
    });
}

test('cancel and rebuild failures show the API reason', async ({ page }) => {
    await mockModpack(page, 'admin', () => undefined, [
        http.post(`${apiUrl}/modpack/builds/:id/cancel`, () => refused('Cancel refused')),
        http.post(`${apiUrl}/modpack/builds/:id/rebuild`, () => refused('Rebuild refused'))
    ]);
    await page.goto('/modpack/builds-dev?build=build-964');
    await page.getByRole('button', { name: 'Cancel build' }).click();
    await expect(page.getByRole('dialog', { name: 'Cancel refused' })).toBeVisible();
    await page.getByRole('dialog', { name: 'Cancel refused' }).getByRole('button', { name: 'Close' }).click();
    await page.goto('/modpack/builds-dev?build=build-963');
    await page.getByRole('button', { name: 'Rebuild' }).click();
    await expect(page.getByRole('dialog', { name: 'Rebuild refused' })).toBeVisible();
});

test('a delayed rebuild accepts one click', async ({ page }) => {
    const gate = deferred();
    const { sent } = await mockModpack(page, 'admin', () => undefined, [
        http.post(`${apiUrl}/modpack/builds/:id/rebuild`, async ({ request }) => {
            record(sent, request, null);
            await gate.done;
            return new HttpResponse(null, { status: 200 });
        })
    ]);
    await page.goto('/modpack/builds-dev?build=build-963');
    const rebuild = page.getByRole('button', { name: 'Rebuild' });
    await rebuild.click({ clickCount: 2 });
    await expect(rebuild).toBeDisabled();
    await expect.poll(() => sent.filter(item => item.path.endsWith('/rebuild'))).toHaveLength(1);
    gate.release();
});

test('the created build stays selected when its event arrives before the response', async ({ page }) => {
    const gate = deferred();
    const { hubs, data, sent } = await mockModpack(page, 'admin', () => undefined, [
        http.post(`${apiUrl}/modpack/newbuild`, async ({ request }) => {
            const body = await request.json();
            record(sent, request, body);
            await gate.done;
            return new HttpResponse(null, { status: 200 });
        })
    ]);
    await page.goto('/modpack/builds-dev');
    await expect.poll(() => hubs.connected('modpack')).toBe(true);
    await page.getByRole('button', { name: 'New build' }).click();
    const dialog = page.getByRole('dialog', { name: 'New build' });
    await dialog.getByRole('combobox', { name: 'Branch' }).click();
    await page.getByRole('option', { name: 'feat/typhoon-damage' }).click();
    await dialog.getByRole('button', { name: 'Run' }).click();
    const commit = { ...data.devBuilds[0].commit, branch: 'feat/typhoon-damage', message: 'requested build' };
    hubs.send('modpack', 'ReceiveBuild', { ...data.devBuilds[1], commit, steps: [] });
    await expect(page.getByRole('navigation', { name: 'Dev builds' })).toContainText('requested build');
    await expect(page).not.toHaveURL(/build=build-963/);
    hubs.send('modpack', 'ReceiveBuild', { ...data.devBuilds[0], id: 'build-requested', buildNumber: 967, commit, steps: [] });
    hubs.send('modpack', 'ReceiveBuild', { ...data.devBuilds[0], id: 'build-other', buildNumber: 968, commit: { ...commit, branch: 'main', message: 'unrelated' }, steps: [] });
    await expect(page).toHaveURL(/build=build-requested/);
    gate.release();
    await expect(page).toHaveURL(/build=build-requested/);
    await expect(page.getByRole('navigation', { name: 'Dev builds' })).toContainText('unrelated');
});

test('a rebuild event before the response selects that rebuild', async ({ page }) => {
    const gate = deferred();
    const { hubs, data, sent } = await mockModpack(page, 'admin', () => undefined, [
        http.post(`${apiUrl}/modpack/builds/:id/rebuild`, async ({ request }) => {
            record(sent, request, null);
            await gate.done;
            return new HttpResponse(null, { status: 200 });
        })
    ]);
    await page.goto('/modpack/builds-dev?build=build-963');
    await expect.poll(() => hubs.connected('modpack')).toBe(true);
    await page.getByRole('button', { name: 'Rebuild' }).click();
    const commit = { ...data.devBuilds[1].commit, message: 'Rebuild of #963' };
    hubs.send('modpack', 'ReceiveBuild', { ...data.devBuilds[1], id: 'build-rebuild', buildNumber: 969, isRebuild: true, commit, running: true, finished: false, steps: [] });
    hubs.send('modpack', 'ReceiveBuild', { ...data.devBuilds[0], id: 'build-other', buildNumber: 970, isRebuild: false, commit: { ...commit, message: 'unrelated' }, steps: [] });
    await expect(page).toHaveURL(/build=build-rebuild/);
    gate.release();
    await expect(page).toHaveURL(/build=build-rebuild/);
});

test('a development rebuild of an older version is selected by number and branch', async ({ page }) => {
    const gate = deferred();
    const { hubs, data } = await mockModpack(page, 'admin', data => {
        const older = data.devBuilds.find(build => build.id === 'build-963');
        if (!older) return;
        older.version = '5.23.0';
        older.commit = { ...older.commit, branch: 'refs/heads/old-feature' };
    }, [http.post(`${apiUrl}/modpack/builds/:id/rebuild`, async () => { await gate.done; return new HttpResponse(null, { status: 200 }); })]);
    await page.goto('/modpack/builds-dev?build=build-963');
    await expect.poll(() => hubs.connected('modpack')).toBe(true);
    await page.getByRole('button', { name: 'Rebuild' }).click();
    const latest = data.devBuilds[0];
    hubs.send('modpack', 'ReceiveBuild', {
        ...latest, id: 'build-rebuilt', buildNumber: 965, version: latest.version, isRebuild: true, running: true, finished: false, steps: [],
        commit: { ...latest.commit, message: 'Rebuild of #963' }
    });
    await expect(page).toHaveURL(/build=build-rebuilt/);
    gate.release();
});

test('a rebuild event does not satisfy a pending new build', async ({ page }) => {
    const gate = deferred();
    const { hubs, data } = await mockModpack(page, 'admin', () => undefined, [
        http.post(`${apiUrl}/modpack/newbuild`, async () => { await gate.done; return new HttpResponse(null, { status: 200 }); })
    ]);
    await page.goto('/modpack/builds-dev');
    await expect.poll(() => hubs.connected('modpack')).toBe(true);
    await page.getByRole('button', { name: 'New build' }).click();
    const dialog = page.getByRole('dialog', { name: 'New build' });
    await dialog.getByRole('combobox', { name: 'Branch' }).click();
    await page.getByRole('option', { name: 'feat/typhoon-damage' }).click();
    await dialog.getByRole('button', { name: 'Run' }).click();
    const commit = { ...data.devBuilds[0].commit, branch: 'feat/typhoon-damage', message: 'Rebuild of #960' };
    hubs.send('modpack', 'ReceiveBuild', { ...data.devBuilds[0], id: 'build-rebuild', buildNumber: 965, isRebuild: true, commit, running: true, finished: false, steps: [] });
    await expect(page).not.toHaveURL(/build=build-rebuild/);
    hubs.send('modpack', 'ReceiveBuild', { ...data.devBuilds[0], id: 'build-requested', buildNumber: 966, isRebuild: false, commit: { ...commit, message: 'requested build' }, steps: [] });
    await expect(page).toHaveURL(/build=build-requested/);
    gate.release();
});

test('a release redeployment event selects the new release build', async ({ page }) => {
    const gate = deferred();
    const { hubs, data } = await mockModpack(page, 'admin', data => {
        data.rcBuilds = [data.rcBuilds[2]];
    }, [http.post(`${apiUrl}/modpack/builds/:id/rebuild`, async () => { await gate.done; return new HttpResponse(null, { status: 200 }); })]);
    const release = data.rcBuilds[0];
    await page.goto(`/modpack/builds-rc?version=${release.version}&build=${release.id}`);
    await expect.poll(() => hubs.connected('modpack')).toBe(true);
    await page.getByRole('button', { name: 'Rebuild' }).click();
    hubs.send('modpack', 'ReceiveReleaseCandidateBuild', { ...release, id: 'redeployed', isRebuild: true, running: true, finished: false,
        commit: { ...release.commit, message: `Re-deployment of release ${release.version}` } });
    await expect(page).toHaveURL(/build=redeployed/);
    gate.release();
});

test('a rebuild unlocks after a different build is cancelled', async ({ page }) => {
    const gate = deferred();
    await mockModpack(page, 'admin', () => undefined, [
        http.post(`${apiUrl}/modpack/builds/:id/rebuild`, async () => { await gate.done; return new HttpResponse(null, { status: 200 }); })
    ]);
    await page.goto('/modpack/builds-dev?build=build-963');
    await page.getByRole('button', { name: 'Rebuild' }).click();
    await page.getByRole('link', { name: /964/ }).click();
    await page.getByRole('button', { name: 'Cancel build' }).click();
    gate.release();
    await page.getByRole('link', { name: /963/ }).click();
    await expect(page.getByRole('button', { name: 'Rebuild' })).toBeEnabled();
});

test('the tablet RC picker lists builds from every version', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 900 });
    await mockModpack(page, 'member');
    await page.goto('/modpack/builds-rc');
    await page.getByRole('combobox', { name: 'Build' }).click();
    await page.getByRole('option', { name: '5.24.2 RC #1' }).click();
    await expect(page).toHaveURL(/version=5\.24\.2&build=build-1-rc3/);
    await expect(page.getByRole('region', { name: '5.24.2 RC #1' })).toBeVisible();
});

test('a failed branches query still accepts a full commit ID', async ({ page }) => {
    const gate = { fail: true };
    const { sent } = await mockModpack(page, 'admin', () => undefined, [
        http.get(`${apiUrl}/github/branches`, () => gate.fail ? refused('GitHub unavailable') : HttpResponse.json(['main']))
    ]);
    await page.goto('/modpack/builds-dev');
    const open = page.getByRole('button', { name: 'New build' });
    await expect(open).toBeEnabled();
    await open.click();
    const dialog = page.getByRole('dialog', { name: 'New build' });
    await expect(dialog).toContainText('GitHub unavailable');
    await dialog.getByRole('button', { name: 'Try again' }).click();
    await expect(dialog).toContainText('GitHub unavailable');
    await dialog.getByLabel('Commit ID').fill('b'.repeat(40));
    await dialog.getByRole('button', { name: 'Run' }).click();
    await expect.poll(() => sent).toEqual([{
        method: 'POST',
        path: '/modpack/newbuild',
        body: { reference: 'b'.repeat(40), ace: false, acre: false, air: false, configuration: 'development' }
    }]);
});

test('an empty branches list still accepts a full commit ID', async ({ page }) => {
    const { sent } = await mockModpack(page, 'admin', data => { data.branches = []; });
    await page.goto('/modpack/builds-dev');
    await expect(page.getByRole('button', { name: 'New build' })).toBeEnabled();
    await page.getByRole('button', { name: 'New build' }).click();
    const dialog = page.getByRole('dialog', { name: 'New build' });
    await dialog.getByLabel('Commit ID').fill('c'.repeat(40));
    await dialog.getByRole('button', { name: 'Run' }).click();
    await expect.poll(() => sent).toEqual([{
        method: 'POST',
        path: '/modpack/newbuild',
        body: { reference: 'c'.repeat(40), ace: false, acre: false, air: false, configuration: 'development' }
    }]);
});

test('deselecting a log line keeps the selected step', async ({ page }) => {
    await mockModpack(page, 'member');
    await page.goto('/modpack/builds-dev?build=build-963&log=true&step=3');
    const log = page.getByRole('log', { name: 'Sources output' });
    await log.getByRole('button', { name: 'Line 4', exact: true }).click();
    await expect(page).toHaveURL(/step=3&line=4/);
    await log.getByRole('button', { name: 'Line 4', exact: true }).click();
    await expect(page).toHaveURL(/step=3(&|$)/);
    await expect(page).not.toHaveURL(/line=/);
    await page.reload();
    await expect(page.getByRole('log', { name: 'Sources output' })).toBeVisible();
});
