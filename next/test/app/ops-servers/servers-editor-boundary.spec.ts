import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl } from '../mock-api';
import { offlineServers, type MockServer } from './servers-fixtures';
import { openServers } from './setup';

const forbidden = 'You do not have the permissions needed to view this page';
const editPath = '/operations/servers?server=server-quaternary&edit=1';

function holdRecheck(target: string) {
    let hits = 0;
    let release = () => {};
    const held = new Promise<void>(resolve => { release = resolve; });
    const handler = http.get(`${apiUrl}/gameservers/available`, async ({ request }) => {
        const name = new URL(request.url).searchParams.get('name');
        if (name !== target) return HttpResponse.json(false);
        hits += 1;
        if (hits === 1) return HttpResponse.json(false);
        await held;
        return HttpResponse.json(false);
    });
    return { handler, hits: () => hits, release };
}

function cors(origin: string) {
    return {
        'access-control-allow-origin': origin,
        'access-control-allow-credentials': 'true',
        'access-control-allow-headers': 'authorization, content-type, x-requested-with, x-signalr-user-agent, hub-connection-id',
        'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE'
    };
}

async function editor(page: Page, handler?: ReturnType<typeof holdRecheck>['handler']) {
    const opened = await openServers(page, 'admin', { servers: offlineServers(), extra: handler ? [handler] : [] }, editPath);
    const form = page.locator('[role="form"]');
    await expect(form.getByLabel('Server password', { exact: true })).toHaveValue('stored-pass');
    await expect.poll(() => opened.hubs.connected('servers'), { message: 'servers hub did not connect' }).toBe(true);
    return { ...opened, form };
}

async function publish(page: Page, hubs: Awaited<ReturnType<typeof editor>>['hubs'], server: MockServer, patch: Partial<MockServer>) {
    const loaded = page.waitForRequest(request => request.method() === 'GET' && new URL(request.url()).pathname === `/gameservers/${server.id}`);
    hubs.send('servers', 'ReceiveServerUpdate', { server: { ...server, ...patch, id: server.id }, instanceCount: 0 });
    await loaded;
}

async function staleSuccess(page: Page, label: string, value: string, saved: Partial<MockServer>, next: Partial<MockServer>) {
    const gate = holdRecheck(value);
    const { form, hubs } = await editor(page, gate.handler);
    const save = form.getByRole('button', { name: 'Save' });
    const server = offlineServers().find(item => item.id === 'server-quaternary');
    if (!server) throw new Error('Quaternary missing from offline fixture');
    await form.getByLabel(label, { exact: true }).fill(value);
    await expect(save).toBeEnabled();
    expect(gate.hits(), `${label} ${value} did not settle its first check`).toBe(1);
    await publish(page, hubs, server, saved);
    await publish(page, hubs, server, next);
    await expect(save).toBeDisabled();
    await expect.poll(() => gate.hits(), { message: `${label} ${value} did not start a fresh check after saved context changed` }).toBe(2);
    await expect(save).toBeDisabled();
    gate.release();
    await expect(save).toBeEnabled();
}

test('a same-id name update from Outpost to Relay blocks Save until a fresh Outpost check', async ({ page }) => {
    await staleSuccess(page, 'Name', 'Outpost', { name: 'Outpost' }, { name: 'Relay' });
});

test('a same-id API port update from 7100 to 7200 blocks Save until a fresh 7100 check', async ({ page }) => {
    await staleSuccess(page, 'API port', '7100', { apiPort: 7100 }, { apiPort: 7200 });
});

function attemptSignal(page: Page, target: string, status: number) {
    return new Promise<string>(resolve => {
        const matches = (url: string) => {
            const parsed = new URL(url);
            return parsed.pathname.endsWith('/gameservers/available') && parsed.searchParams.get('name') === target;
        };
        const finish = (signal: string) => {
            page.off('response', onResponse);
            page.off('requestfailed', onFailed);
            resolve(signal);
        };
        const onResponse = (response: { url: () => string; status: () => number }) => {
            if (matches(response.url()) && response.status() === status) finish('response');
        };
        const onFailed = (request: { url: () => string; failure: () => { errorText: string } | null }) => {
            if (matches(request.url())) finish(`cancelled:${request.failure()?.errorText ?? 'unknown'}`);
        };
        page.on('response', onResponse);
        page.on('requestfailed', onFailed);
    });
}

async function lateForbidden(page: Page, label: string, first: string, next: string, status = 403) {
    let firstHits = 0;
    let nextHits = 0;
    let releaseFirst: (status: number) => void = () => {};
    let releaseNext = () => {};
    const firstHeld = new Promise<number>(resolve => { releaseFirst = resolve; });
    const nextHeld = new Promise<void>(resolve => { releaseNext = resolve; });
    await openServers(page, 'admin', { servers: offlineServers() }, editPath);
    const form = page.locator('[role="form"]');
    await expect(form.getByLabel('Server password', { exact: true })).toHaveValue('stored-pass');
    await page.route(`${apiUrl}/gameservers/available*`, async route => {
        const request = route.request();
        const origin = request.headers().origin ?? new URL(page.url()).origin;
        if (request.method() === 'OPTIONS') {
            await route.fulfill({ status: 204, headers: cors(origin) });
            return;
        }
        const name = new URL(request.url()).searchParams.get('name');
        const fulfill = async (status: number, body: string) => {
            try {
                await route.fulfill({ status, headers: { ...cors(origin), 'content-type': 'application/json' }, body });
            } catch (error) {
                if (!String(error).includes('aborted') && !request.failure()) throw error;
            }
        };
        if (name === first) {
            firstHits += 1;
            const status = await firstHeld;
            await fulfill(status, JSON.stringify({ error: 'Forbidden', statusCode: status }));
            return;
        }
        if (name === next) {
            nextHits += 1;
            await nextHeld;
            await fulfill(200, 'false');
            return;
        }
        await route.fallback();
    });
    const input = form.getByLabel(label, { exact: true });
    const save = form.getByRole('button', { name: 'Save' });
    await input.fill(first);
    await expect.poll(() => firstHits, { message: `${label} ${first} did not start its held check` }).toBe(1);
    await page.clock.pauseAt(new Date('2026-12-12T20:00:00Z'));
    const settled = attemptSignal(page, first, status);
    await input.fill(next);
    releaseFirst(status);
    const signal = await settled;
    if (signal === 'response') {
        const left = await page.waitForURL(url => !String(url).includes('edit=1'), { timeout: 2000 }).then(() => true, () => false);
        expect(left, `${label} ${first} late ${status} closed the editor (${signal})`).toBe(false);
    }
    await expect(page).toHaveURL(/edit=1/);
    await expect(page).not.toHaveURL(/\/login/);
    await expect(form).toBeVisible();
    await expect(page.getByText(forbidden)).toHaveCount(0);
    await expect(save).toBeDisabled();
    await page.clock.runFor(500);
    await expect.poll(() => nextHits, { message: `${label} ${next} did not start the replacement check` }).toBe(1);
    await expect(save).toBeDisabled();
    releaseNext();
    await expect(save).toBeEnabled();
    expect(signal, `${label} ${first} late ${status} was not delivered or cancelled`).toMatch(/response|cancelled/);
}

test('a superseded name check returning 403 leaves the editor open', async ({ page }) => {
    await lateForbidden(page, 'Name', 'Outpost', 'Relay');
});

test('a superseded API port check returning 403 leaves the editor open', async ({ page }) => {
    await lateForbidden(page, 'API port', '7100', '7200');
});

test('a superseded name check returning 401 leaves the editor open', async ({ page }) => {
    await lateForbidden(page, 'Name', 'Outpost', 'Relay', 401);
});

test('a superseded API port check returning 401 leaves the editor open', async ({ page }) => {
    await lateForbidden(page, 'API port', '7100', '7200', 401);
});

test('07100 is rejected when another server already uses canonical port 7100', async ({ page }) => {
    const servers = offlineServers();
    const halo = servers.find(item => item.id === 'server-halo');
    if (!halo) throw new Error('HALO server missing from offline fixture');
    halo.apiPort = 7100;
    const { calls } = await openServers(page, 'admin', { servers }, editPath);
    const form = page.getByRole('form', { name: 'Edit Quaternary' });
    await expect(form.getByLabel('Server password', { exact: true })).toHaveValue('stored-pass');
    const save = form.getByRole('button', { name: 'Save' });
    await form.getByLabel('API port', { exact: true }).fill('07100');
    await expect(form.getByLabel('API port', { exact: true }).locator('..')).toContainText('That API port is already in use');
    await expect(save).toBeDisabled();
    const names = calls.filter(call => call.path.startsWith('/gameservers/available')).map(call => new URL(`http://localhost${call.path}`).searchParams.get('name'));
    expect(names, `API port availability checked ${names.join(', ') || 'nothing'} instead of 7100`).toContain('7100');
    expect(names, '07100 was checked as text').not.toContain('07100');
    expect(calls.filter(call => call.method === 'PATCH' || call.method === 'PUT'), 'a write was sent for canonical port 7100').toEqual([]);
});

async function armCredentialEdit(page: Page, id: string, value: string) {
    await page.addInitScript(() => {
        const original = Promise.prototype.then;
        let edit: { id: string; value: string } | null = null;
        Object.assign(window, { __queueEditOnSecrets: (fieldId: string, fieldValue: string) => { edit = { id: fieldId, value: fieldValue }; } });
        Promise.prototype.then = function (onFulfilled, onRejected) {
            return original.call(this, function (this: unknown, result: { password?: string; adminPassword?: string }) {
                const out = typeof onFulfilled === 'function' ? onFulfilled.call(this, result) : result;
                if (edit && result?.password === 'stored-pass' && result?.adminPassword === 'stored-admin') {
                    const planned = edit;
                    edit = null;
                    Promise.prototype.then = original;
                    const input = document.getElementById(planned.id);
                    if (!(input instanceof HTMLInputElement)) throw new Error(`missing ${planned.id}`);
                    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
                    if (!setter) throw new Error('input value setter missing');
                    setter.call(input, planned.value);
                    input.dispatchEvent(new Event('input', { bubbles: true }));
                }
                return out;
            }, onRejected);
        };
    });
    let release = () => {};
    const held = new Promise<void>(resolve => { release = resolve; });
    const handler = http.get(`${apiUrl}/gameservers/server-quaternary`, async () => {
        await held;
        return HttpResponse.json({ password: 'stored-pass', adminPassword: 'stored-admin' });
    });
    const opened = await openServers(page, 'admin', { servers: offlineServers(), extra: [handler] }, editPath);
    const form = page.getByRole('form', { name: 'Edit Quaternary' });
    await expect(form.getByLabel('Server password', { exact: true })).toHaveValue('');
    await page.evaluate(({ fieldId, fieldValue }) => {
        const queue = (window as { __queueEditOnSecrets?: (id: string, value: string) => void }).__queueEditOnSecrets;
        if (!queue) throw new Error('credential edit hook was not installed');
        queue(fieldId, fieldValue);
    }, { fieldId: id, fieldValue: value });
    return { ...opened, form, release };
}

async function queuedCredentialEdit(page: Page, label: string, id: string, value: string, body: Record<string, unknown>) {
    const { calls, form, release } = await armCredentialEdit(page, id, value);
    release();
    await expect(form.getByLabel(label, { exact: true })).toHaveValue(value);
    await expect(form.getByLabel('Server password', { exact: true })).toHaveValue('stored-pass');
    await expect(form.getByLabel('Admin password', { exact: true })).toHaveValue('stored-admin');
    const save = form.getByRole('button', { name: 'Save' });
    await expect(save).toBeEnabled();
    await save.click();
    await expect.poll(() => calls.find(call => call.method === 'PATCH')?.body).toMatchObject(body);
}

test('a name edit queued before credential hydration keeps both stored passwords', async ({ page }) => {
    await queuedCredentialEdit(page, 'Name', 'ops-server-name', 'Outpost', { name: 'Outpost', password: 'stored-pass', adminPassword: 'stored-admin' });
});

test('an API port edit queued before credential hydration keeps both stored passwords', async ({ page }) => {
    await queuedCredentialEdit(page, 'API port', 'ops-server-apiPort', '7100', { apiPort: 7100, password: 'stored-pass', adminPassword: 'stored-admin' });
});
