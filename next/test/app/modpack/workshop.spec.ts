import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl } from '../mock-api';
import { now, workshopMods } from './fixtures';
import { mockModpack, type ModpackData } from './mock-modpack';

const attention = (data: ModpackData) => { data.mods = workshopMods(true); };
const section = (page: Page, name: string) => page.getByRole('region', { name });
const row = (page: Page, name: string) => page.getByTestId('workshop-mod').filter({ hasText: name });

test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(now);
    await page.setViewportSize({ width: 1440, height: 1000 });
});

test('a member sees mods grouped by status without admin actions', async ({ page }) => {
    await mockModpack(page, 'member', attention);
    await page.goto('/modpack/workshop');
    await expect(page.getByRole('region')).toHaveText([/^Needs attention2/, /^In progress1/, /^Updates available2/, /^Pending release1/, /^Installed14/, /^Uninstalled1/]);
    await expect(section(page, 'Installed').getByTestId('workshop-mod').first()).toContainText('@CBA_A3');
    await expect(row(page, 'EW Drone Jammer')).toContainText('Updated on Steam 25 Oct');
    await expect(page.getByRole('button', { name: /Install mod|Update |Uninstall |Delete |Retry/ })).toHaveCount(0);
    await row(page, 'Zeus Enhanced Extras').getByRole('button', { name: 'View error Zeus Enhanced Extras' }).click();
    await expect(page.getByRole('dialog')).toContainText('Download failed: Steam timed out');
});

test('search filters by name and is kept in the URL', async ({ page }) => {
    await mockModpack(page, 'member');
    await page.goto('/modpack/workshop');
    await page.getByRole('textbox', { name: 'Search mods' }).fill('cup');
    await expect(page).toHaveURL(/filter=cup/);
    await expect(page.getByTestId('workshop-mod')).toHaveCount(6);
    await page.reload();
    await expect(page.getByRole('textbox', { name: 'Search mods' })).toHaveValue('cup');
    await expect(page.getByTestId('workshop-mod')).toHaveCount(6);
    await page.getByRole('textbox', { name: 'Search mods' }).fill('nothing like this');
    await expect(page.getByTestId('modpack')).toContainText('No mods match your search');
});

test('an admin installs a mod from a Workshop link', async ({ page }) => {
    const { sent } = await mockModpack(page, 'admin');
    await page.goto('/modpack/workshop');
    await page.getByRole('button', { name: 'Install mod' }).click();
    const dialog = page.getByRole('dialog', { name: 'Install a Workshop mod' });
    await expect(dialog.getByRole('button', { name: 'Install' })).toBeDisabled();
    await expect(dialog.getByLabel('Root folder name (optional)')).toBeDisabled();
    await dialog.getByLabel('Steam ID or Workshop link').fill('https://steamcommunity.com/sharedfiles/filedetails/?id=463939057');
    await dialog.getByRole('checkbox', { name: 'Install as root mod' }).click();
    await dialog.getByLabel('Root folder name (optional)').fill('@ACE');
    await dialog.getByRole('button', { name: 'Install' }).click();
    await expect(dialog).toHaveCount(0);
    expect(sent).toEqual([{ method: 'POST', path: '/workshop', body: { steamId: '463939057', rootMod: true, folderName: '@ACE' } }]);
});

test('an admin updates a mod and it shows as updating straight away', async ({ page }) => {
    const { sent } = await mockModpack(page, 'admin');
    await page.goto('/modpack/workshop');
    const icon = row(page, 'EW Drone Jammer').getByRole('button', { name: /^Update / }).locator('.mi');
    await expect(icon).toHaveText('keyboard_double_arrow_up');
    await expect.poll(() => icon.evaluate(element => element.scrollWidth)).toBeLessThanOrEqual(24);
    await row(page, 'EW Drone Jammer').getByRole('button', { name: 'Update EW Drone Jammer' }).click();
    await expect(section(page, 'In progress')).toContainText('EW Drone Jammer');
    expect(sent).toEqual([{ method: 'POST', path: '/workshop/450814997/update', body: {} }]);
});

test('an admin uninstalls a released mod after confirming', async ({ page }) => {
    const { sent } = await mockModpack(page, 'admin');
    await page.goto('/modpack/workshop');
    await row(page, '@CBA_A3').getByRole('button', { name: 'Uninstall @CBA_A3' }).click();
    const confirm = page.getByRole('dialog', { name: 'Uninstall @CBA_A3?' });
    await confirm.getByRole('button', { name: 'Cancel' }).click();
    expect(sent).toEqual([]);
    await row(page, '@CBA_A3').getByRole('button', { name: 'Uninstall @CBA_A3' }).click();
    await page.getByRole('dialog', { name: 'Uninstall @CBA_A3?' }).getByRole('button', { name: 'Uninstall' }).click();
    await expect.poll(() => sent).toEqual([{ method: 'POST', path: '/workshop/450815000/uninstall', body: {} }]);
});

test('an unreleased mod is removed through uninstall and an uninstalled one is deleted', async ({ page }) => {
    const { sent } = await mockModpack(page, 'admin');
    await page.goto('/modpack/workshop');
    await row(page, 'Kidal Terrain').getByRole('button', { name: 'Delete Kidal Terrain' }).click();
    await page.getByRole('dialog', { name: 'Delete Kidal Terrain?' }).getByRole('button', { name: 'Delete' }).click();
    await row(page, 'Old Terrain').getByRole('button', { name: 'Delete Old Terrain' }).click();
    await page.getByRole('dialog', { name: 'Delete Old Terrain?' }).getByRole('button', { name: 'Delete' }).click();
    await expect.poll(() => sent).toEqual([
        { method: 'POST', path: '/workshop/450814999/uninstall', body: {} },
        { method: 'DELETE', path: '/workshop/450816000', body: null }
    ]);
});

test('an admin retries a failed mod', async ({ page }) => {
    const { sent } = await mockModpack(page, 'admin', attention);
    await page.goto('/modpack/workshop');
    await row(page, 'Zeus Enhanced Extras').getByRole('button', { name: 'Retry Zeus Enhanced Extras' }).click();
    await expect.poll(() => sent).toEqual([{ method: 'POST', path: '/workshop/450817001/retry', body: {} }]);
});

test('an admin resolves an intervention by choosing PBOs and extensions', async ({ page }) => {
    const { sent } = await mockModpack(page, 'admin', attention);
    await page.goto('/modpack/workshop');
    await row(page, 'Jet Pack Mod').getByRole('button', { name: 'Select files to install' }).click();
    const dialog = page.getByRole('dialog', { name: 'Select PBOs to install' });
    await expect(dialog.getByRole('checkbox', { name: 'jetpack_core.pbo' })).toBeChecked();
    await expect(dialog.getByRole('checkbox', { name: 'jetpack_fx.pbo' })).not.toBeChecked();
    await expect(dialog.getByRole('checkbox', { name: 'jetpack_debug.pbo' })).toBeDisabled();
    await expect(dialog.getByRole('checkbox', { name: 'jetpack_old.pbo' })).toBeDisabled();
    await expect(dialog).toContainText('CONFLICT');
    await expect(dialog).toContainText('REMOVED');
    await dialog.getByRole('button', { name: 'Unlock jetpack_debug.pbo' }).click();
    await dialog.getByRole('checkbox', { name: 'jetpack_debug.pbo' }).click();
    await dialog.getByRole('checkbox', { name: 'jetpack_fx.pbo' }).click();
    await dialog.getByRole('button', { name: 'Next' }).click();
    const extensions = page.getByRole('dialog', { name: 'Select extensions to install' });
    await extensions.getByRole('button', { name: 'Select all' }).click();
    await extensions.getByRole('button', { name: 'Submit' }).click();
    await expect(extensions).toHaveCount(0);
    expect(sent).toEqual([{ method: 'POST', path: '/workshop/450817000/resolve', body: { selectedPbos: ['jetpack_core.pbo', 'jetpack_debug.pbo', 'jetpack_fx.pbo'], selectedExtensions: ['jetpack_x64.dll'] } }]);
});

test('hub updates reload the changed mod', async ({ page }) => {
    const { hubs, data, calls } = await mockModpack(page, 'member', attention);
    await page.goto('/modpack/workshop');
    await expect.poll(() => hubs.connected('modpack')).toBe(true);
    const mods = data.mods as { id: string; status: string; statusMessage: string }[];
    const updating = mods.find(mod => mod.id === 'mod-450817002')!;
    updating.status = 'InstalledPendingRelease';
    updating.statusMessage = 'Updated, ships with the next release';
    hubs.send('modpack', 'ReceiveWorkshopModUpdate', 'mod-450817002');
    await expect(section(page, 'Pending release')).toContainText('RHS Compat ACE');
    expect(calls).toContain('GET /workshop/mod-450817002');
});

test('the mod name opens its Steam and release links', async ({ page }) => {
    await mockModpack(page, 'member');
    await page.goto('/modpack/workshop');
    await row(page, '@CBA_A3').getByRole('button', { name: '@CBA_A3' }).click();
    await expect(row(page, '@CBA_A3').getByRole('link', { name: /^Steam Workshop ?450815000$/ })).toHaveAttribute('href', 'https://steamcommunity.com/sharedfiles/filedetails/?id=450815000');
    await expect(row(page, '@CBA_A3').getByRole('link', { name: /^Added with ?5\.19\.0$/ })).toHaveAttribute('href', '/modpack/releases?version=5.19.0');
});

test('a failed Steam date query is unknown until retry', async ({ page }) => {
    const gate = { fail: true };
    await mockModpack(page, 'member', () => undefined, [
        http.get(`${apiUrl}/workshop/updatedDates`, () => gate.fail
            ? HttpResponse.json({ error: 'Steam dates unavailable', statusCode: 502, detailCode: 0, validation: { reports: [] } }, { status: 502 })
            : HttpResponse.json([{ steamId: '450814997', updatedDate: '2026-10-26T10:00:00Z' }]))
    ]);
    await page.goto('/modpack/workshop');
    const failed = page.getByRole('alert');
    await expect(failed).toContainText('Steam update dates did not load');
    await expect(failed).toContainText('Steam dates unavailable');
    await expect(row(page, 'EW Drone Jammer')).toContainText('Update status unknown');
    await expect(section(page, 'Updates available')).toHaveCount(0);
    gate.fail = false;
    await failed.getByRole('button', { name: 'Try again' }).click();
    await expect(section(page, 'Updates available')).toContainText('EW Drone Jammer');
    await expect(row(page, 'EW Drone Jammer')).toContainText('Updated on Steam 26 Oct');
});

test('phone rows keep uninstall in the actions menu', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const { sent } = await mockModpack(page, 'admin');
    await page.goto('/modpack/workshop');
    await row(page, '@CBA_A3').getByRole('button', { name: 'Actions for @CBA_A3' }).click();
    await page.getByRole('menuitem', { name: /Uninstall/ }).click();
    await page.getByRole('dialog', { name: 'Uninstall @CBA_A3?' }).getByRole('button', { name: 'Uninstall' }).click();
    await expect.poll(() => sent).toEqual([{ method: 'POST', path: '/workshop/450815000/uninstall', body: {} }]);
});

for (const width of [1440, 768, 375]) {
    test(`every section shows all its mods and only the page scrolls at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 500 });
        await mockModpack(page, 'admin');
        await page.goto('/modpack/workshop');
        await expect(section(page, 'Installed').getByTestId('workshop-mod').first()).toBeVisible();
        const hidden = await page.locator('.mwp').evaluateAll(elements => elements.map(element => element.scrollHeight - element.clientHeight));
        expect(hidden.length).toBeGreaterThan(0);
        expect(hidden).toEqual(hidden.map(() => 0));
        expect(await page.locator('#main').evaluate(element => element.scrollHeight > element.clientHeight)).toBe(true);
        const last = page.getByTestId('workshop-mod').last();
        await last.scrollIntoViewIfNeeded();
        await expect(last).toBeInViewport({ ratio: 1 });
    });
}
