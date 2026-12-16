import { expect, test } from '@playwright/test';
import { offlineServers } from './servers-fixtures';
import { openServers } from './setup';

test('a reserved server name is checked on the read route and never posted to kill or disable', async ({ page }) => {
    const { calls } = await openServers(page, 'admin', { servers: offlineServers() });
    await page.getByRole('link', { name: /Add server/ }).first().click();
    const form = page.getByRole('form', { name: 'New server' });
    await form.getByLabel('Name', { exact: true }).fill('killall');
    await expect(form).toContainText('killall is a reserved server name');
    await expect(form.getByRole('button', { name: 'Add server' })).toBeDisabled();
    await form.getByLabel('Name', { exact: true }).fill('disabled');
    await expect(form).toContainText('disabled is a reserved server name');
    await expect(form.getByRole('button', { name: 'Add server' })).toBeDisabled();
    expect(calls.some(call => call.method === 'POST' && (call.path === '/gameservers/killall' || call.path === '/gameservers/disabled'))).toBe(false);
});

test('an admin adds a server with three headless clients', async ({ page }) => {
    const { calls } = await openServers(page, 'admin', { servers: offlineServers() });
    await page.getByRole('link', { name: /Add server/ }).first().click();
    const form = page.getByRole('form', { name: 'New server' });
    await expect(form.getByRole('button', { name: 'Add server' })).toBeDisabled();
    await form.getByLabel('Name', { exact: true }).fill('Main');
    await expect(form).toContainText('That name is already in use');
    await form.getByLabel('Name', { exact: true }).fill('Training');
    await form.getByLabel('Display name in the server browser').fill('UKSF | Training');
    await form.getByLabel('Port', { exact: true }).fill('2402');
    await form.getByLabel('API port').fill('7000');
    await form.getByRole('radio', { name: '3' }).click();
    await form.getByLabel('Profile name').fill('TrainingServer');
    await form.getByLabel('Server password', { exact: true }).fill('train');
    await form.getByLabel('Admin password', { exact: true }).fill('train-admin');
    await form.getByRole('button', { name: 'Add server' }).click();
    await expect.poll(() => calls.find(call => call.method === 'PUT')).toEqual({ method: 'PUT', path: '/gameservers', body: { name: 'Training', hostName: 'UKSF | Training', port: 2402, apiPort: 7000, numberHeadlessClients: 3, profileName: 'TrainingServer', password: 'train', adminPassword: 'train-admin', environment: 0, serverOption: 0 } });
    await expect(form).toHaveCount(0);
});

test('editing a server patches its settings, and mod changes post the mods', async ({ page }) => {
    const { calls } = await openServers(page, 'admin', { servers: offlineServers() }, '/operations/servers?server=server-quaternary');
    await page.getByRole('link', { name: 'Edit' }).click();
    const form = page.getByRole('form', { name: 'Edit Quaternary' });
    await expect(form.getByRole('radio', { name: '1' })).toHaveAttribute('aria-checked', 'true');
    await expect(form.getByLabel('Server password', { exact: true })).toHaveValue('stored-pass');
    await form.getByRole('radio', { name: '2' }).click();
    await form.getByRole('button', { name: 'Save' }).click();
    await expect.poll(() => calls.find(call => call.method === 'PATCH')?.body).toMatchObject({ id: 'server-quaternary', name: 'Quaternary', numberHeadlessClients: 2, password: 'stored-pass', adminPassword: 'stored-admin' });
    expect(calls.some(call => call.method === 'GET' && call.path === '/gameservers/server-quaternary')).toBe(true);
    await expect(page.getByTestId('server-detail')).toBeVisible();
});

test('a SERVERS member edits only the mods', async ({ page }) => {
    const servers = offlineServers().map(server => ({ ...server, password: '', adminPassword: '' }));
    const { calls } = await openServers(page, 'servers', { servers }, '/operations/servers?server=server-quaternary&edit=1');
    const form = page.getByRole('form', { name: 'Edit Quaternary' });
    await expect(form.getByLabel('Name', { exact: true })).toBeDisabled();
    await expect(form.getByLabel('Server password', { exact: true })).toHaveCount(0);
    await expect(form.getByLabel('Admin password', { exact: true })).toHaveCount(0);
    await form.getByRole('checkbox', { name: '@zen loaded by all' }).click();
    await form.getByRole('button', { name: 'Save' }).click();
    await expect.poll(() => calls.find(call => call.path.endsWith('/mods'))?.method).toBe('POST');
    const body = calls.find(call => call.path.endsWith('/mods'))?.body as { mods: { name: string }[]; serverMods: { name: string }[] };
    expect(body.mods.map(mod => mod.name)).toContain('@zen');
    expect(body.serverMods.map(mod => mod.name)).toEqual(['@uksf_server']);
    expect(calls.some(call => call.method === 'PATCH')).toBe(false);
});

test('deleting a server asks first, then deletes it', async ({ page }) => {
    const { calls } = await openServers(page, 'admin', { servers: offlineServers() }, '/operations/servers?server=server-halo');
    await page.getByRole('button', { name: 'Delete HALO' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Deletes the HALO server and its settings');
    await page.getByTestId('scrim').click({ position: { x: 20, y: 600 } });
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await page.getByRole('button', { name: 'Delete HALO' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete server' }).click();
    await expect.poll(() => calls).toEqual([{ method: 'DELETE', path: '/gameservers/server-halo', body: undefined }]);
});

test('uploading missions posts the files and reports the result', async ({ page }) => {
    const { calls } = await openServers(page, 'admin', { servers: offlineServers() });
    await page.getByLabel('Mission files').setInputFiles({ name: 'NewOp.Altis.pbo', mimeType: 'application/octet-stream', buffer: Buffer.from('pbo') });
    await expect.poll(() => calls).toEqual([{ method: 'POST', path: '/missions/upload', body: 'form' }]);
    await expect(page.getByRole('dialog')).toContainText('Uploaded NewOp.Altis.pbo');
    await page.getByRole('dialog').getByRole('button', { name: 'OK' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('turning server control off posts the new state', async ({ page }) => {
    const { calls } = await openServers(page, 'admin', { servers: offlineServers() });
    await page.getByRole('switch', { name: 'Server control' }).click();
    await expect.poll(() => calls).toEqual([{ method: 'POST', path: '/gameservers/disabled', body: { state: true } }]);
});

test('the server log streams lines from the hub and searches them', async ({ page }) => {
    const { hubs } = await openServers(page, 'admin', {}, '/operations/servers?log=server-main');
    await expect.poll(() => hubs.connected('servers')).toBe(true);
    const lines = ['20:00:01 Mission file: kr_iron_wake_3', '20:00:02 [uksf] (common) INFO: Ready', '20:00:03 Warning Message: No entry bin\\config.bin', '20:00:04 [ace] (medical) ERROR: Failed'];
    await expect.poll(async () => { hubs.send('servers', 'ReceiveLogContent', 'server-main', 'Server', lines, 0, true); return page.getByTestId('log-lines').locator('div i').count(); }).toBe(4);
    await page.getByLabel('Search the log').fill('ready');
    await expect(page.getByTestId('server-log')).toContainText('1 of 1');
    hubs.send('servers', 'ReceiveLogAppend', 'server-main', 'Server', ['20:00:05 [uksf] (common) INFO: ready again']);
    await expect(page.getByTestId('server-log')).toContainText('1 of 2');
    await page.getByRole('button', { name: 'Level' }).click();
    await page.getByRole('menuitemcheckbox', { name: /error/ }).click();
    await expect(page.getByTestId('log-lines').locator('div i')).toHaveCount(1);
});
