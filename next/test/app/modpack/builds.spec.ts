import { expect, test } from '@playwright/test';
import { now } from './fixtures';
import { mockModpack } from './mock-modpack';

test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(now);
    await page.setViewportSize({ width: 1440, height: 1000 });
});

test('a member sees dev builds and the selected build without admin actions', async ({ page }) => {
    const { calls } = await mockModpack(page, 'member');
    await page.goto('/modpack/builds-dev');
    const modpack = page.getByTestId('modpack');
    await expect(page).toHaveURL(/build=build-964/);
    await expect(modpack.getByRole('heading', { level: 1 }).first()).toHaveText('Modpack');
    await expect(modpack).toContainText('Dev build #964');
    await expect(modpack.getByRole('navigation', { name: 'Dev builds' }).getByRole('link')).toHaveCount(10);
    await expect(modpack.getByRole('button', { name: 'New build' })).toHaveCount(0);
    await expect(modpack.getByRole('button', { name: 'Cancel build' })).toHaveCount(0);
    await expect(modpack.getByRole('button', { name: 'Rebuild' })).toHaveCount(0);
    expect(calls).not.toContain('GET /github/branches');
    await modpack.getByRole('link', { name: /#961/ }).click();
    await expect(page).toHaveURL(/build=build-961/);
    await expect(modpack).toContainText('Dev build #961');
    await expect(modpack).toContainText('Failed');
});

test('an admin starts a new build from a branch with the force flags', async ({ page }) => {
    const { sent } = await mockModpack(page, 'admin');
    await page.goto('/modpack/builds-dev');
    await page.getByRole('button', { name: 'New build' }).click();
    const dialog = page.getByRole('dialog', { name: 'New build' });
    await dialog.getByRole('combobox', { name: 'Branch' }).click();
    await page.getByRole('option', { name: 'feat/typhoon-damage' }).click();
    await dialog.getByRole('checkbox', { name: 'Force ACE build' }).click();
    await dialog.getByRole('checkbox', { name: 'Force Air build' }).click();
    await dialog.getByRole('button', { name: 'Run' }).click();
    await expect(dialog).toHaveCount(0);
    expect(sent).toEqual([{ method: 'POST', path: '/modpack/newbuild', body: { reference: 'feat/typhoon-damage', ace: true, acre: false, air: true, configuration: 'development' } }]);
});

test('a build from No branch needs a full 40 character commit ID', async ({ page }) => {
    const { sent } = await mockModpack(page, 'admin');
    await page.goto('/modpack/builds-dev');
    await page.getByRole('button', { name: 'New build' }).click();
    const dialog = page.getByRole('dialog', { name: 'New build' });
    const run = dialog.getByRole('button', { name: 'Run' });
    await expect(run).toBeDisabled();
    await dialog.getByLabel('Commit ID').fill('3f9c2ab');
    await expect(dialog).toContainText('Commit ID format is invalid');
    await expect(run).toBeDisabled();
    await dialog.getByLabel('Commit ID').fill('a'.repeat(40));
    await dialog.getByRole('combobox', { name: 'Configuration' }).click();
    await page.getByRole('option', { name: 'Release' }).click();
    await run.click();
    await expect.poll(() => sent).toEqual([{ method: 'POST', path: '/modpack/newbuild', body: { reference: 'a'.repeat(40), ace: false, acre: false, air: false, configuration: 'release' } }]);
});

test('the new build dialog closes with Escape and Cancel', async ({ page }) => {
    await mockModpack(page, 'admin');
    await page.goto('/modpack/builds-dev');
    await page.getByRole('button', { name: 'New build' }).click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('button', { name: 'New build' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('an admin cancels a running build and rebuilds a finished one', async ({ page }) => {
    const { sent } = await mockModpack(page, 'admin');
    await page.goto('/modpack/builds-dev?build=build-964');
    await page.getByRole('button', { name: 'Cancel build' }).click();
    await expect(page.getByRole('button', { name: 'Cancel build' })).toHaveCount(0);
    await page.goto('/modpack/builds-dev?build=build-963');
    await page.getByRole('button', { name: 'Rebuild' }).click();
    await expect.poll(() => sent).toEqual([
        { method: 'POST', path: '/modpack/builds/build-964/cancel', body: null },
        { method: 'POST', path: '/modpack/builds/build-963/rebuild', body: null }
    ]);
});

test('the build list follows hub updates', async ({ page }) => {
    const { hubs, data } = await mockModpack(page, 'member');
    await page.goto('/modpack/builds-dev?build=build-963');
    await expect.poll(() => hubs.connected('modpack')).toBe(true);
    hubs.send('modpack', 'ReceiveBuild', { ...data.devBuilds[0], id: 'build-966', buildNumber: 966, commit: { ...data.devBuilds[0].commit, message: 'feat: new hub build' }, steps: [] });
    await expect(page.getByRole('navigation', { name: 'Dev builds' })).toContainText('feat: new hub build');
});

test('the build log selects the running step, streams lines and links a line', async ({ page }) => {
    const { hubs, data } = await mockModpack(page, 'member');
    await page.goto('/modpack/builds-dev?build=build-964&log=true');
    const steps = page.getByRole('navigation', { name: 'Build steps' });
    await expect(steps.getByRole('button', { name: /Build UKSF/ })).toHaveAttribute('aria-current', 'step');
    const log = page.getByRole('log', { name: 'Build UKSF output' });
    await expect(log).toContainText('INFO Built uksf_weapons.pbo');
    await expect.poll(() => hubs.connected('modpack')).toBe(true);
    const running = data.devBuilds[0].steps[6];
    hubs.send('modpack', 'ReceiveBuildStep', { ...running, logs: [...running.logs, { text: 'INFO Signed uksf_air.pbo', colour: 'inherit' }] });
    await expect(log).toContainText('INFO Signed uksf_air.pbo');
    await steps.getByRole('button', { name: /Prep/ }).click();
    await expect(page).toHaveURL(/step=1(&|$)/);
    await expect(page.getByRole('log', { name: 'Prep output' })).toBeVisible();
});

test('a log line in a running build opens from a click on the text', async ({ page }) => {
    await mockModpack(page, 'member');
    await page.goto('/modpack/builds-dev?build=build-964&log=true');
    const log = page.getByRole('log', { name: 'Build UKSF output' });
    await log.getByText('INFO Built uksf_weapons.pbo').click();
    await expect(page).toHaveURL(/line=\d+/);
    await expect(log.locator('[data-line].on')).toContainText('INFO Built uksf_weapons.pbo');
});

test('a log line in a running build opens from the keyboard', async ({ page }) => {
    await mockModpack(page, 'member');
    await page.goto('/modpack/builds-dev?build=build-964&log=true');
    const log = page.getByRole('log', { name: 'Build UKSF output' });
    const row = log.locator('[data-line]', { hasText: 'INFO Built uksf_weapons.pbo' });
    const line = row.getByRole('button', { name: /^Line \d+$/ });
    await line.focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/line=\d+/);
    await expect(line).toHaveAttribute('aria-pressed', 'true');
    await expect(row).toHaveClass(/\bon\b/);
    expect((await row.boundingBox())?.height).toBe(20);
});

test('a finished build log keeps the selected step and line in the URL', async ({ page }) => {
    await mockModpack(page, 'member');
    await page.goto('/modpack/builds-dev?build=build-963&log=true&step=3');
    const log = page.getByRole('log', { name: 'Sources output' });
    await log.getByRole('button', { name: 'Line 4', exact: true }).click();
    await expect(page).toHaveURL(/line=4/);
    await expect(log.getByRole('button', { name: 'Line 4', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.reload();
    await expect(page.getByRole('log', { name: 'Sources output' }).getByRole('button', { name: 'Line 4', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('link', { name: 'Back to build' }).click();
    await expect(page).not.toHaveURL(/log=/);
});

test('RC builds group by version and have no add row', async ({ page }) => {
    await mockModpack(page, 'admin');
    await page.goto('/modpack/builds-rc');
    const list = page.getByRole('navigation', { name: 'Release candidates' });
    await expect(page).toHaveURL(/version=5\.24\.3&build=/);
    await expect(list.getByRole('link')).toHaveText([/5\.24\.3/, /RC #2/, /RC #1/, /5\.24\.2/]);
    await expect(page.getByRole('button', { name: 'New build' })).toHaveCount(0);
    await list.getByRole('link', { name: /5\.24\.2/ }).click();
    await expect(list.getByRole('link', { name: /Release$/ })).toBeVisible();
});

test('empty and missing builds show their states', async ({ page }) => {
    await mockModpack(page, 'admin', data => { data.devBuilds = []; data.rcBuilds = []; });
    await page.goto('/modpack/builds-dev');
    await expect(page.getByTestId('modpack')).toContainText('No dev builds yet');
    await page.goto('/modpack/builds-rc');
    await expect(page.getByTestId('modpack')).toContainText('No release candidates');
});

test('phone dev builds open as a list and a detail page', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await mockModpack(page, 'member');
    await page.goto('/modpack/builds-dev');
    await expect(page).not.toHaveURL(/build=/);
    await page.getByRole('link', { name: /#962/ }).click();
    await expect(page.getByRole('heading', { name: '#962' })).toBeVisible();
    await page.getByRole('link', { name: 'Back to dev builds' }).click();
    await expect(page).toHaveURL(/\/modpack\/builds-dev$/);
});
