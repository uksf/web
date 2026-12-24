import { expect, test } from '@playwright/test';
import { adminApi, apiError, route } from './admin-mocks';
import { adminHandlers } from './admin-handlers';
import { infrastructure } from './page-fixtures';

test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 1440, height: 1000 }); });

test('An outdated build with running servers says to stop them first and blocks the update', async ({ page }) => {
    const { recorder } = await adminApi(page, recorder => adminHandlers(recorder));
    await page.goto('/admin/servers');
    await expect(page.locator('.sth')).toContainText('Update needed');
    await expect(page.locator('.cmp')).toContainText('Build ID24672274chevron_right25628655');
    await expect(page.locator('.cmp')).toContainText('Arma version2.22');
    await expect(page.locator('.upd9')).toContainText('Stop every server first. 2 servers are running: Main and Dev');
    await expect(page.getByRole('button', { name: 'Update' })).toBeDisabled();
    for (const path of ['isUpdating', 'latest', 'current', 'installed']) expect(recorder.find('GET', `/servers/infrastructure/${path}`)).toHaveLength(1);
});

test('An outdated build with every server stopped updates and reports the new version', async ({ page }) => {
    let installed = infrastructure.installed;
    const { recorder } = await adminApi(page, recorder => [
        route(recorder, 'get', '/servers/infrastructure/installed', () => installed),
        route(recorder, 'get', '/servers/infrastructure/update', () => { installed = { ...installed, installedVersion: '2.24' }; return { newVersion: '2.24', updateOutput: 'Success! App 233780 fully installed.' }; }),
        ...adminHandlers(recorder, { gameServers: infrastructure.stopped })
    ]);
    await page.goto('/admin/servers');
    await page.getByRole('button', { name: 'Update' }).click();
    await expect(page.getByRole('dialog')).toContainText('Arma server updatedFrom 2.22 to 2.24');
    await expect(page.getByRole('dialog')).toContainText('Success! App 233780 fully installed.');
    expect(recorder.find('GET', '/servers/infrastructure/update')).toHaveLength(1);
    await expect(page.locator('.cmp')).toContainText('Arma version2.24');
});

test('An up-to-date build can be forced with Shift held', async ({ page }) => {
    const { recorder } = await adminApi(page, recorder => [route(recorder, 'get', '/servers/infrastructure/update', { newVersion: '2.22', updateOutput: 'Already up to date' }), ...adminHandlers(recorder, { current: infrastructure.upToDate, gameServers: infrastructure.stopped })]);
    await page.goto('/admin/servers');
    await expect(page.locator('.sth')).toContainText('Up to date');
    await expect(page.getByRole('button', { name: 'Update' })).toBeDisabled();
    await page.keyboard.down('Shift');
    await expect(page.getByRole('button', { name: 'Force update' })).toBeEnabled();
    await page.getByRole('button', { name: 'Force update' }).click();
    await page.keyboard.up('Shift');
    await expect(page.getByRole('dialog')).toContainText('Already up to date');
    expect(recorder.find('GET', '/servers/infrastructure/update')).toHaveLength(1);
});

test('A failed update shows the API error', async ({ page }) => {
    await adminApi(page, recorder => [route(recorder, 'get', '/servers/infrastructure/update', () => apiError('SteamCMD exited with code 8', 500)), ...adminHandlers(recorder, { gameServers: infrastructure.stopped })]);
    await page.goto('/admin/servers');
    await page.getByRole('button', { name: 'Update' }).click();
    await expect(page.getByRole('dialog')).toContainText('SteamCMD exited with code 8');
});

test('Update stays unavailable until the updating flag has loaded', async ({ page }) => {
    let release = () => undefined as void;
    const held = new Promise<void>(resolve => { release = resolve; });
    const { recorder } = await adminApi(page, recorder => [
        route(recorder, 'get', '/servers/infrastructure/isUpdating', async () => { await held; return false; }),
        ...adminHandlers(recorder, { gameServers: infrastructure.stopped })
    ]);
    await page.goto('/admin/servers');
    await expect.poll(() => recorder.find('GET', '/servers/infrastructure/latest').length).toBeGreaterThan(0);
    await expect.poll(() => recorder.find('GET', '/gameservers').length).toBeGreaterThan(0);
    await expect(page.getByRole('button', { name: 'Update' })).toHaveCount(0);
    release();
    await expect(page.getByRole('button', { name: 'Update' })).toBeEnabled();
});

test('Update waits for fresh safety checks after navigating back', async ({ page }) => {
    let returning = false;
    let release = () => undefined as void;
    const held = new Promise<void>(resolve => { release = resolve; });
    const { recorder } = await adminApi(page, recorder => [
        route(recorder, 'get', '/servers/infrastructure/isUpdating', async () => { if (returning) await held; return false; }),
        route(recorder, 'get', '/gameservers', async () => { if (returning) await held; return infrastructure.stopped; }),
        ...adminHandlers(recorder)
    ]);
    await page.goto('/admin/servers');
    await expect(page.getByRole('button', { name: 'Update' })).toBeEnabled();
    await page.getByRole('link', { name: 'Backups' }).click();
    returning = true;
    await page.getByRole('link', { name: 'Arma server' }).click();
    await expect.poll(() => recorder.find('GET', '/gameservers').length).toBe(2);
    await expect(page.getByRole('button', { name: 'Update' })).toBeDisabled();
    release();
    await expect(page.getByRole('button', { name: 'Update' })).toBeEnabled();
});

test('a paused refresh with cached idle data does not enable Update', async ({ page }) => {
    await adminApi(page, recorder => [
        route(recorder, 'get', '/gameservers', infrastructure.stopped),
        ...adminHandlers(recorder)
    ]);
    await page.goto('/admin/servers');
    await expect(page.getByRole('button', { name: 'Update' })).toBeEnabled();
    await page.evaluate(() => {
        Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false });
        window.dispatchEvent(new Event('offline'));
    });
    await page.getByRole('link', { name: 'Backups' }).click();
    await page.getByRole('link', { name: 'Arma server' }).click();
    await expect(page.locator('.sth')).toContainText('Update needed');
    await expect(page.getByRole('button', { name: 'Update' })).toBeDisabled();
    await page.evaluate(() => {
        Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => true });
        window.dispatchEvent(new Event('online'));
    });
    await expect(page.getByRole('button', { name: 'Update' })).toBeEnabled();
});

test('A failed game-server list does not offer Update', async ({ page }) => {
    await adminApi(page, recorder => [
        route(recorder, 'get', '/gameservers', () => apiError('Servers unavailable', 500)),
        ...adminHandlers(recorder)
    ]);
    await page.goto('/admin/servers');
    await expect(page.getByRole('alert')).toContainText('Servers unavailable');
    await expect(page.getByRole('button', { name: 'Update' })).toHaveCount(0);
});

test('An in-progress update is refreshed until it finishes', async ({ page }) => {
    let updating = true;
    const { recorder } = await adminApi(page, recorder => [
        route(recorder, 'get', '/servers/infrastructure/isUpdating', () => updating),
        ...adminHandlers(recorder, { gameServers: infrastructure.stopped, current: infrastructure.upToDate })
    ]);
    await page.clock.install();
    await page.goto('/admin/servers');
    await expect(page.getByRole('button', { name: 'Updating…' })).toBeDisabled();
    const before = recorder.find('GET', '/servers/infrastructure/isUpdating').length;
    await page.clock.runFor(2000);
    await expect.poll(() => recorder.find('GET', '/servers/infrastructure/isUpdating').length).toBeGreaterThan(before);
    updating = false;
    await page.clock.runFor(2000);
    await expect(page.getByRole('button', { name: 'Updating…' })).toHaveCount(0);
});

test('Server status that fails to load shows the failed state', async ({ page }) => {
    await adminApi(page, recorder => [route(recorder, 'get', '/servers/infrastructure/latest', () => apiError('Steam did not answer', 500)), ...adminHandlers(recorder)]);
    await page.goto('/admin/servers');
    await expect(page.getByText('The server status did not load')).toBeVisible();
});
