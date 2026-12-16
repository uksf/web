import { expect, test } from '@playwright/test';
import { offlineServers } from './servers-fixtures';
import { openServers } from './setup';

test('loading credentials leaves settings unchanged and a mods-only save does not patch settings', async ({ page }) => {
    const { calls } = await openServers(page, 'admin', { servers: offlineServers() }, '/operations/servers?server=server-quaternary&edit=1');
    const form = page.getByRole('form', { name: 'Edit Quaternary' });
    await expect(form.getByLabel('Server password', { exact: true })).toHaveValue('stored-pass');
    await expect(form.getByRole('button', { name: 'Save' })).toBeDisabled();
    await form.getByRole('checkbox', { name: '@zen loaded by all' }).click();
    await form.getByRole('button', { name: 'Save' }).click();
    await expect.poll(() => calls.some(call => call.method === 'POST' && call.path.endsWith('/mods'))).toBe(true);
    expect(calls.some(call => call.method === 'PATCH')).toBe(false);
});

test('save is disabled immediately while checking a changed server name', async ({ page }) => {
    await openServers(page, 'admin', { servers: offlineServers() }, '/operations/servers?server=server-quaternary&edit=1');
    const form = page.getByRole('form', { name: 'Edit Quaternary' });
    await expect(form.getByLabel('Server password', { exact: true })).toHaveValue('stored-pass');
    let release: () => void = () => {};
    const held = new Promise<void>(resolve => { release = resolve; });
    let started: () => void = () => {};
    const requestStarted = new Promise<void>(resolve => { started = resolve; });
    await page.route('**/gameservers/available?name=killall*', async route => {
        started();
        await held;
        await route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ statusCode: 400, error: 'killall is a reserved server name' }) });
    });
    await form.getByLabel('Name', { exact: true }).fill('killall');
    await requestStarted;
    const disabled = await form.getByRole('button', { name: 'Save' }).isDisabled();
    release();
    expect(disabled).toBe(true);
    await expect(form).toContainText('killall is a reserved server name');
});
