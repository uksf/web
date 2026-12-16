import { expect, test } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl } from '../mock-api';
import { fixedNow, offlineServers } from './servers-fixtures';
import { openServers } from './setup';

const secrets = { password: 'stored-pass', adminPassword: 'stored-admin' };

function holdSecrets() {
    let release: () => void = () => {};
    const held = new Promise<void>(resolve => { release = resolve; });
    const handler = http.get(`${apiUrl}/gameservers/server-quaternary`, async () => {
        await held;
        return HttpResponse.json(secrets);
    });
    return { release, handler };
}

async function openHeldEditor(page: import('@playwright/test').Page) {
    const gate = holdSecrets();
    const opened = await openServers(page, 'admin', { servers: offlineServers(), extra: [gate.handler] }, '/operations/servers?server=server-quaternary&edit=1');
    const form = page.getByRole('form', { name: 'Edit Quaternary' });
    await expect(form.getByLabel('Server password', { exact: true })).toHaveValue('');
    return { ...opened, form, release: gate.release };
}

const field = (form: import('@playwright/test').Locator, label: string) => form.getByLabel(label, { exact: true }).locator('..');

test('editing only the server password still hydrates the admin password and save sends that pair', async ({ page }) => {
    const { calls, form, release } = await openHeldEditor(page);
    await form.getByLabel('Server password', { exact: true }).fill('typed-pass');
    release();
    await expect(form.getByLabel('Admin password', { exact: true })).toHaveValue('stored-admin');
    await expect(form.getByLabel('Server password', { exact: true })).toHaveValue('typed-pass');
    await form.getByRole('button', { name: 'Save' }).click();
    await expect.poll(() => calls.find(call => call.method === 'PATCH')?.body).toMatchObject({ password: 'typed-pass', adminPassword: 'stored-admin' });
});

test('editing only the admin password still hydrates the server password and save sends that pair', async ({ page }) => {
    const { calls, form, release } = await openHeldEditor(page);
    await form.getByLabel('Admin password', { exact: true }).fill('typed-admin');
    release();
    await expect(form.getByLabel('Server password', { exact: true })).toHaveValue('stored-pass');
    await expect(form.getByLabel('Admin password', { exact: true })).toHaveValue('typed-admin');
    await form.getByRole('button', { name: 'Save' }).click();
    await expect.poll(() => calls.find(call => call.method === 'PATCH')?.body).toMatchObject({ password: 'stored-pass', adminPassword: 'typed-admin' });
});

test('a server password cleared before credentials arrive stays blank and the saved pair is the baseline', async ({ page }) => {
    const { form, release } = await openHeldEditor(page);
    await form.getByLabel('Server password', { exact: true }).fill('temp');
    await form.getByLabel('Server password', { exact: true }).fill('');
    release();
    await expect(form.getByLabel('Admin password', { exact: true })).toHaveValue('stored-admin');
    await expect(form.getByLabel('Server password', { exact: true })).toHaveValue('');
    await form.getByLabel('Server password', { exact: true }).fill('stored-pass');
    await expect(form.getByRole('button', { name: 'Save' })).toBeDisabled();
});

test('a 503 name check and a network port check block saving until each current check succeeds', async ({ page }) => {
    let nameOpen = true;
    let portOpen = true;
    let releaseStale: () => void = () => {};
    const stale = new Promise<void>(resolve => { releaseStale = resolve; });
    const handler = http.get(`${apiUrl}/gameservers/available`, async ({ request }) => {
        const name = new URL(request.url).searchParams.get('name');
        if (name === 'Held') {
            await stale;
            return HttpResponse.json(false);
        }
        if (name === 'Outpost') return nameOpen ? HttpResponse.json({ error: 'Servers are unavailable', statusCode: 503 }, { status: 503 }) : HttpResponse.json(false);
        return HttpResponse.json(false);
    });
    const { calls } = await openServers(page, 'admin', { servers: offlineServers(), extra: [handler] }, '/operations/servers?server=server-quaternary&edit=1');
    await page.route('**/gameservers/available?*', async route => {
        const name = new URL(route.request().url()).searchParams.get('name');
        if (name === '7100' && portOpen) {
            await route.abort('internetdisconnected');
            return;
        }
        await route.fallback();
    });
    const form = page.getByRole('form', { name: 'Edit Quaternary' });
    await expect(form.getByLabel('Server password', { exact: true })).toHaveValue('stored-pass');
    const name = field(form, 'Name');
    const port = field(form, 'API port');
    const heldRequest = page.waitForRequest(request => request.url().includes('name=Held'));
    await form.getByLabel('Name', { exact: true }).fill('Held');
    await heldRequest;
    await form.getByLabel('Name', { exact: true }).fill('Outpost');
    await expect(name).toContainText('Servers are unavailable');
    await expect(port).not.toContainText('Servers are unavailable');
    releaseStale();
    await expect(name).toContainText('Servers are unavailable');
    expect(calls.filter(call => call.method === 'PATCH' || call.method === 'PUT')).toEqual([]);
    await expect(form.getByRole('button', { name: 'Save' })).toBeDisabled();
    nameOpen = false;
    await form.getByLabel('Name', { exact: true }).fill('Quaternary');
    await form.getByLabel('Name', { exact: true }).fill('Outpost');
    await expect(name).not.toContainText('Servers are unavailable');
    await form.getByLabel('API port').fill('7100');
    await expect(port).toContainText('Network error - unable to reach the server', { timeout: 15_000 });
    await expect(name).not.toContainText('Network error - unable to reach the server');
    expect(calls.filter(call => call.method === 'PATCH' || call.method === 'PUT')).toEqual([]);
    await expect(form.getByRole('button', { name: 'Save' })).toBeDisabled();
    portOpen = false;
    await form.getByLabel('API port').fill('6400');
    await form.getByLabel('API port').fill('7100');
    await expect(form.getByRole('button', { name: 'Save' })).toBeEnabled();
    await form.getByRole('button', { name: 'Save' }).click();
    await expect.poll(() => calls.find(call => call.method === 'PATCH')?.body).toMatchObject({ name: 'Outpost', apiPort: 7100, password: 'stored-pass', adminPassword: 'stored-admin' });
});

function failedAvailability(target: string) {
    let hits = 0;
    let others = 0;
    let release = () => {};
    const held = new Promise<void>(resolve => { release = resolve; });
    const handler = http.get(`${apiUrl}/gameservers/available`, async ({ request }) => {
        const name = new URL(request.url).searchParams.get('name');
        if (name !== target) {
            others += 1;
            return HttpResponse.json(false);
        }
        hits += 1;
        if (hits === 1) return HttpResponse.json({ error: 'Servers are unavailable', statusCode: 503 }, { status: 503 });
        await held;
        return HttpResponse.json(false);
    });
    return { handler, hits: () => hits, others: () => others, release };
}

async function returnWithinDebounce(page: import('@playwright/test').Page, label: string, value: string, other: string) {
    const gate = failedAvailability(value);
    const { calls } = await openServers(page, 'admin', { servers: offlineServers(), extra: [gate.handler] }, '/operations/servers?server=server-quaternary&edit=1');
    const form = page.getByRole('form', { name: 'Edit Quaternary' });
    await expect(form.getByLabel('Server password', { exact: true })).toHaveValue('stored-pass');
    const input = form.getByLabel(label, { exact: true });
    await input.fill(value);
    await expect(field(form, label)).toContainText('Servers are unavailable');
    await expect(form.getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(gate.hits(), `${label} first check did not run`).toBe(1);
    const skipped = gate.others();
    await page.clock.pauseAt(fixedNow);
    await input.fill(other);
    await input.fill(value);
    expect(gate.others(), `${label} left ${value} before the debounce settled`).toBe(skipped);
    expect(gate.hits(), `${label} repeated the check before the debounce settled`).toBe(1);
    await page.clock.runFor(500);
    await expect.poll(() => gate.hits(), { timeout: 2_000 }).toBe(2);
    await expect(form.getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(calls.filter(call => call.method === 'PATCH' || call.method === 'PUT')).toEqual([]);
    gate.release();
    await expect(field(form, label)).not.toContainText('Servers are unavailable');
    await expect(form.getByRole('button', { name: 'Save' })).toBeEnabled();
}

test('a failed name check is requested again when that name returns within the debounce', async ({ page }) => {
    await returnWithinDebounce(page, 'Name', 'Outpost', 'Relay');
});

test('a failed API port check is requested again when that port returns within the debounce', async ({ page }) => {
    await returnWithinDebounce(page, 'API port', '7100', '7200');
});
