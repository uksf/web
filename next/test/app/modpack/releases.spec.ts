import { expect, test } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl } from '../mock-api';
import { now, releases } from './fixtures';
import { mockModpack } from './mock-modpack';

test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(now);
    await page.setViewportSize({ width: 1440, height: 1000 });
});

test('a member sees published releases without drafts or admin actions', async ({ page }) => {
    const { calls } = await mockModpack(page, 'member');
    await page.goto('/modpack/releases');
    await expect(page).toHaveURL(/version=5\.24\.2/);
    const list = page.getByRole('navigation', { name: 'Releases' });
    await expect(list.getByRole('link')).toHaveCount(13);
    await expect(list).not.toContainText('5.24.3');
    const detail = page.getByRole('region', { name: 'Release 5.24.2' });
    await expect(detail).toContainText('Released 24 Oct 2026');
    await expect(detail.getByRole('heading', { name: 'Added' })).toBeVisible();
    await expect(detail).toContainText('Medical - Tourniquet timer shown on the casualty card');
    await expect(page.getByRole('button', { name: /New release|Data export|Edit draft/ })).toHaveCount(0);
    expect(calls).not.toContain('GET /modpack/gamedata');
    await list.getByRole('link', { name: /5\.23\.9/ }).click();
    await expect(page).toHaveURL(/version=5\.23\.9/);
    await expect(page.getByRole('region', { name: 'Release 5.23.9' })).toBeVisible();
});

test('the version query parameter deep links a release', async ({ page }) => {
    await mockModpack(page, 'member');
    await page.goto('/modpack/releases?version=5.23.12');
    await expect(page.getByRole('region', { name: 'Release 5.23.12' })).toContainText('Released 5 Sep 2026');
});

test('an admin cannot add a release while a draft exists', async ({ page }) => {
    await mockModpack(page, 'admin');
    await page.goto('/modpack/releases');
    await expect(page).toHaveURL(/version=5\.24\.3/);
    await expect(page.getByRole('button', { name: 'New release' })).toBeDisabled();
});

test('arrow keys move from Patch to Major', async ({ page }) => {
    const { sent } = await mockModpack(page, 'admin', data => { data.releases = releases(false); });
    await page.goto('/modpack/releases');
    await page.getByRole('button', { name: 'New release' }).click();
    const dialog = page.getByRole('dialog', { name: 'New release' });
    const patch = dialog.getByRole('radio', { name: /5\.24\.3 Patch/ });
    await expect(patch).toBeChecked();
    await page.keyboard.press('Tab');
    await expect(patch).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(dialog.getByRole('radio', { name: /6\.0\.0 Major/ })).toBeChecked();
    await dialog.getByRole('button', { name: 'Create' }).click();
    await expect.poll(() => sent).toEqual([{ method: 'POST', path: '/modpack/releases/6.0.0', body: {} }]);
});

test('an admin creates a new release with the patch version by default', async ({ page }) => {
    const { sent } = await mockModpack(page, 'admin', data => { data.releases = releases(false); });
    await page.goto('/modpack/releases');
    await page.getByRole('button', { name: 'New release' }).click();
    const dialog = page.getByRole('dialog', { name: 'New release' });
    await expect(dialog).toContainText('Previous version5.24.2');
    await expect(dialog.getByRole('radio', { name: /5\.24\.3/ })).toBeChecked();
    await dialog.getByRole('radio', { name: /5\.25\.0/ }).click();
    await dialog.getByRole('button', { name: 'Create' }).click();
    await expect(dialog).toHaveCount(0);
    expect(sent).toEqual([{ method: 'POST', path: '/modpack/releases/5.25.0', body: {} }]);
    await expect(page.getByRole('dialog')).toContainText('Version 5.25.0 created');
});

test('an admin edits, previews and saves a draft changelog', async ({ page }) => {
    const { sent } = await mockModpack(page, 'admin');
    await page.goto('/modpack/releases');
    const detail = page.getByRole('region', { name: 'Release 5.24.3' });
    await detail.getByRole('button', { name: 'Edit draft' }).click();
    const editor = detail.getByRole('textbox', { name: 'Changelog' });
    await expect(editor).toHaveValue(/#### Added/);
    await editor.fill('#### Added\n- Typhoon - New damage model');
    await detail.getByRole('tab', { name: 'Preview' }).click();
    await expect(detail.getByRole('listitem')).toHaveText(['Typhoon - New damage model']);
    await detail.getByRole('button', { name: 'Save draft' }).click();
    await expect(detail).toContainText('Typhoon - New damage model');
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ method: 'PATCH', path: '/modpack/releases/5.24.3', body: { version: '5.24.3', isDraft: true } });
    expect((sent[0].body as { changelog: string }).changelog).toContain('Typhoon - New damage model');
});

test('an admin discards draft changes', async ({ page }) => {
    const { sent } = await mockModpack(page, 'admin');
    await page.goto('/modpack/releases');
    const detail = page.getByRole('region', { name: 'Release 5.24.3' });
    await detail.getByRole('button', { name: 'Edit draft' }).click();
    await detail.getByRole('textbox', { name: 'Changelog' }).fill('nothing');
    await detail.getByRole('button', { name: 'Discard changes' }).click();
    await expect(detail).toContainText('Typhoon - New textures');
    expect(sent).toEqual([]);
});

test('an admin regenerates the changelog from the API', async ({ page }) => {
    const draft = { ...releases()[0], changelog: '#### Fixed\n- Regenerated entry' };
    const { sent } = await mockModpack(page, 'admin', () => undefined, [http.put(`${apiUrl}/modpack/releases/:version/changelog`, async ({ request }) => {
        sent.push({ method: 'PUT', path: new URL(request.url).pathname, body: await request.json() });
        return HttpResponse.json(draft);
    })]);
    await page.goto('/modpack/releases');
    await page.getByRole('button', { name: 'Regenerate changelog' }).click();
    await expect(page.getByRole('region', { name: 'Release 5.24.3' })).toContainText('Regenerated entry');
    expect(sent).toEqual([{ method: 'PUT', path: '/modpack/releases/5.24.3/changelog', body: {} }]);
});

test('releasing a draft calls the API and opens the RC build log', async ({ page }) => {
    const { sent } = await mockModpack(page, 'admin');
    await page.goto('/modpack/releases');
    await page.getByRole('button', { name: 'Release 5.24.3' }).click();
    await expect(page).toHaveURL(/\/modpack\/builds-rc\?version=5\.24\.3&log=true/);
    expect(sent).toEqual([{ method: 'PUT', path: '/modpack/releases/5.24.3', body: {} }]);
});

test('the data export menu offers only the files that exist', async ({ page }) => {
    await mockModpack(page, 'admin', () => undefined, [http.get(`${apiUrl}/modpack/gamedata/:version/:file`, () => new HttpResponse('class CfgPatches {};', { status: 200 }))]);
    await page.goto('/modpack/releases?version=5.24.2');
    await page.getByRole('button', { name: 'Data export' }).click();
    const menu = page.getByRole('menu', { name: 'Data export' });
    await expect(menu.getByRole('menuitem')).toHaveText(['Config', 'CBA Settings']);
    const download = page.waitForEvent('download');
    await menu.getByRole('menuitem', { name: 'Config' }).click();
    expect((await download).suggestedFilename()).toBe('config_5.24.2.cpp');
    await page.goto('/modpack/releases?version=5.24.1');
    await expect(page.getByRole('button', { name: 'Data export' })).toHaveCount(0);
});

test('a release from the hub appears in the list', async ({ page }) => {
    const { hubs } = await mockModpack(page, 'member');
    await page.goto('/modpack/releases');
    await expect.poll(() => hubs.connected('modpack')).toBe(true);
    hubs.send('modpack', 'ReceiveRelease', { ...releases()[1], id: 'r-new', version: '5.24.4', timestamp: '2026-10-27T12:00:00Z', isDraft: false });
    await expect(page.getByRole('navigation', { name: 'Releases' })).toContainText('5.24.4');
});

test('phone releases open from a list into a detail page', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await mockModpack(page, 'member');
    await page.goto('/modpack/releases');
    await page.getByRole('link', { name: /5\.24\.1/ }).click();
    await expect(page.getByRole('heading', { name: '5.24.1' })).toBeVisible();
    await page.getByRole('link', { name: 'Back to releases' }).click();
    await expect(page).toHaveURL(/\/modpack\/releases$/);
});

test('a failed load shows the failed state', async ({ page }) => {
    await mockModpack(page, 'member', () => undefined, [http.get(`${apiUrl}/modpack/releases`, () => HttpResponse.json({ error: 'Down', statusCode: 500 }, { status: 500 }))]);
    await page.goto('/modpack/releases');
    await expect(page.getByTestId('modpack')).toContainText('Releases did not load');
});

for (const action of ['save', 'regenerate', 'release'] as const) {
    test(`a failed ${action} reports the reason and keeps the draft`, async ({ page }) => {
        const failure = () => HttpResponse.json({ error: `${action} unavailable`, statusCode: 500 }, { status: 500 });
        await mockModpack(page, 'admin', () => undefined, [
            http.patch(`${apiUrl}/modpack/releases/:version`, failure),
            http.put(`${apiUrl}/modpack/releases/:version/changelog`, failure),
            http.put(`${apiUrl}/modpack/releases/:version`, failure)
        ]);
        await page.goto('/modpack/releases');
        const detail = page.getByRole('region', { name: 'Release 5.24.3' });
        if (action === 'save') {
            await detail.getByRole('button', { name: 'Edit draft' }).click();
            await detail.getByRole('textbox', { name: 'Changelog' }).fill('Unsaved changelog');
            await detail.getByRole('button', { name: 'Save draft' }).click();
        } else {
            await detail.getByRole('button', { name: action === 'release' ? 'Release 5.24.3' : 'Regenerate changelog' }).click();
        }
        await expect(page.getByText(`${action} unavailable`)).toBeVisible();
        if (action === 'save') await expect(detail.getByRole('textbox', { name: 'Changelog' })).toHaveValue('Unsaved changelog');
        else await expect(detail).toContainText('Typhoon - New textures');
    });
}

test('a short previous version offers valid next versions without NaN', async ({ page }) => {
    await mockModpack(page, 'admin', data => { data.releases = [{ ...releases(false)[0], version: '5.24' }]; });
    await page.goto('/modpack/releases');
    await page.getByRole('button', { name: 'New release' }).click();
    const dialog = page.getByRole('dialog', { name: 'New release' });
    await expect(dialog.getByRole('radio', { name: /6\.0\.0 Major/ })).toBeVisible();
    await expect(dialog.getByRole('radio', { name: /5\.25\.0 Minor/ })).toBeVisible();
    await expect(dialog.getByRole('radio', { name: /5\.24\.1 Patch/ })).toBeChecked();
});

test('a 401 while downloading game data revokes the session and goes to login', async ({ page }) => {
    await mockModpack(page, 'admin', () => undefined, [http.get(`${apiUrl}/modpack/gamedata/:version/:file`, () => HttpResponse.json({ error: 'expired', statusCode: 401 }, { status: 401 }))]);
    await page.goto('/modpack/releases?version=5.24.2');
    await page.getByRole('button', { name: 'Data export' }).click();
    await page.getByRole('menu', { name: 'Data export' }).getByRole('menuitem', { name: 'Config' }).click();
    await expect(page).toHaveURL(/\/login$/);
});
