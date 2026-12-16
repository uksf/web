import { expect, test, type Page } from '@playwright/test';
import { http } from 'msw';
import { apiUrl } from '../mock-api';
import { fixedNow, offlineServers, type MockServer } from './servers-fixtures';
import { openServers } from './setup';

const forbidden = 'You do not have the permissions needed to view this page';
const editPath = '/operations/servers?server=server-quaternary&edit=1';

type Probe = { target: string; held: boolean; abortedAtCommit?: boolean };

async function holdAtCommit(page: Page, target: string) {
    await page.addInitScript(name => {
        const real = window.fetch.bind(window);
        const probe: Probe & { resolve?: (response: Response) => void; signal?: AbortSignal } = { target: name, held: false };
        Object.assign(window, { __probe: probe });
        window.fetch = (input, init) => {
            const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, window.location.href);
            if (probe.held || !url.pathname.endsWith('/gameservers/available') || url.searchParams.get('name') !== probe.target) return real(input, init);
            probe.held = true;
            probe.signal = init?.signal ?? undefined;
            return new Promise<Response>((resolve, reject) => {
                probe.resolve = resolve;
                init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
            });
        };
        Object.assign(window, {
            __deliverAtCommit: (status: number, selector: string, present: boolean) => {
                const observer = new MutationObserver(() => {
                    if (!!document.querySelector(selector) !== present) return;
                    observer.disconnect();
                    probe.abortedAtCommit = probe.signal?.aborted ?? false;
                    probe.resolve?.(new Response(JSON.stringify({ error: 'Denied', statusCode: status }), { status, headers: { 'content-type': 'application/json' } }));
                });
                observer.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
            }
        });
        const commits: (() => void)[] = [];
        Object.assign(window, {
            __REACT_DEVTOOLS_GLOBAL_HOOK__: { supportsFiber: true, isDisabled: false, renderers: new Map(), inject: () => 1, checkDCE: () => undefined, onCommitFiberUnmount: () => undefined, onPostCommitFiberRoot: () => undefined, onCommitFiberRoot: () => commits.forEach(sample => sample()) },
            __deliverAtLayout: (status: number, selector: string) => {
                commits.push(() => {
                    if (probe.abortedAtCommit !== undefined || !document.querySelector(selector)) return;
                    probe.abortedAtCommit = probe.signal?.aborted ?? false;
                    probe.resolve?.(new Response(JSON.stringify({ error: 'Denied', statusCode: status }), { status, headers: { 'content-type': 'application/json' } }));
                });
            }
        });
    }, target);
}

const probe = (page: Page) => page.evaluate(() => ({ ...(window as unknown as { __probe: Probe }).__probe }));

async function heldEditor(page: Page, label: string, value: string) {
    await holdAtCommit(page, value);
    const opened = await openServers(page, 'admin', { servers: offlineServers() }, editPath);
    const form = page.locator('[role="form"]');
    await expect(form.getByLabel('Server password', { exact: true })).toHaveValue('stored-pass');
    await expect.poll(() => opened.hubs.connected('servers'), { message: 'servers hub did not connect' }).toBe(true);
    await form.getByLabel(label, { exact: true }).fill(value);
    await expect.poll(async () => (await probe(page)).held, { message: `${label} ${value} did not start its held check` }).toBe(true);
    return { ...opened, form };
}

async function unauthorizedThroughRemoval(page: Page, label: string, value: string) {
    const { form } = await heldEditor(page, label, value);
    await page.evaluate(() => (window as unknown as { __deliverAtCommit: (status: number, selector: string, present: boolean) => void }).__deliverAtCommit(401, '[role="form"]', false));
    await form.getByRole('button', { name: 'Cancel' }).click();
    await expect(form).toHaveCount(0);
    await expect.poll(async () => (await probe(page)).abortedAtCommit, { message: `${label} ${value} check was not settled when the editor left` }).toBeDefined();
    expect((await probe(page)).abortedAtCommit, `${label} ${value} check was still live when the editor was removed`).toBe(true);
    await expect(page).toHaveURL(/\/operations\/servers\?server=server-quaternary$/);
    expect(await page.evaluate(() => window.localStorage.getItem('access_token')), `${label} ${value} late 401 cleared the session`).not.toBeNull();
}

async function forbiddenThroughInvalidation(page: Page, label: string, value: string, patch: Partial<MockServer>) {
    const { form, hubs } = await heldEditor(page, label, value);
    const server = offlineServers().find(item => item.id === 'server-quaternary');
    if (!server) throw new Error('Quaternary missing from offline fixture');
    await page.evaluate(() => (window as unknown as { __deliverAtLayout: (status: number, selector: string) => void }).__deliverAtLayout(403, '[role="form"][aria-label="Edit Relay"]'));
    hubs.send('servers', 'ReceiveServerUpdate', { server: { ...server, ...patch, name: 'Relay', id: server.id }, instanceCount: 0 });
    await expect(page.getByRole('form', { name: 'Edit Relay' })).toBeVisible();
    await expect.poll(async () => (await probe(page)).abortedAtCommit, { message: `${label} ${value} check was not settled when its saved context changed` }).toBeDefined();
    expect((await probe(page)).abortedAtCommit, `${label} ${value} check was still live when its saved context changed`).toBe(true);
    await expect(page).toHaveURL(/edit=1/);
    await expect(page.getByText(forbidden)).toHaveCount(0);
    await expect(form).toBeVisible();
}

test('a name check held through editor removal cannot end the session with a 401', async ({ page }) => {
    await unauthorizedThroughRemoval(page, 'Name', 'Outpost');
});

test('an API port check held through editor removal cannot end the session with a 401', async ({ page }) => {
    await unauthorizedThroughRemoval(page, 'API port', '7100');
});

test('a name check invalidated by a saved-name change cannot show the forbidden message', async ({ page }) => {
    await forbiddenThroughInvalidation(page, 'Name', 'Outpost', {});
});

test('an API port check invalidated by a saved-port change cannot show the forbidden message', async ({ page }) => {
    await forbiddenThroughInvalidation(page, 'API port', '7100', { apiPort: 7200 });
});

test('API port 2147483648 shows a field error and sends no lookup or write', async ({ page }) => {
    const { calls, requests } = await openServers(page, 'admin', { servers: offlineServers() }, editPath);
    const form = page.getByRole('form', { name: 'Edit Quaternary' });
    await expect(form.getByLabel('Server password', { exact: true })).toHaveValue('stored-pass');
    const input = form.getByLabel('API port', { exact: true });
    const save = form.getByRole('button', { name: 'Save' });
    await page.clock.pauseAt(fixedNow);
    await input.fill('2147483648');
    await page.clock.runFor(500);
    await expect(input.locator('..')).toContainText('API port must be 2147483647 or less');
    await expect(save).toBeDisabled();
    await save.click({ force: true });
    const lookups = requests.filter(call => call.includes('/gameservers/available'));
    expect(lookups, `2147483648 was looked up: ${lookups.join(', ')}`).toEqual([]);
    expect(calls.filter(call => call.method === 'PATCH' || call.method === 'PUT'), 'a write was sent for API port 2147483648').toEqual([]);
    await input.fill('2147483647');
    await page.clock.runFor(500);
    await expect(input.locator('..')).not.toContainText('API port must be 2147483647 or less');
    await expect.poll(() => requests.filter(call => call.includes('/gameservers/available')).length, { message: '2147483647 was not looked up' }).toBe(1);
});

test('a saved API port 7100 reformatted as 07100 starts no lookup and does not block an unrelated save', async ({ page }) => {
    const servers = offlineServers();
    const quaternary = servers.find(item => item.id === 'server-quaternary');
    if (!quaternary) throw new Error('Quaternary missing from offline fixture');
    quaternary.apiPort = 7100;
    const held = http.get(`${apiUrl}/gameservers/available`, () => new Promise<never>(() => undefined));
    const { calls, requests } = await openServers(page, 'admin', { servers, extra: [held] }, editPath);
    const form = page.getByRole('form', { name: 'Edit Quaternary' });
    await expect(form.getByLabel('Server password', { exact: true })).toHaveValue('stored-pass');
    await page.clock.pauseAt(fixedNow);
    await form.getByLabel('API port', { exact: true }).fill('07100');
    await form.getByLabel('Profile name', { exact: true }).fill('Relay profile');
    await page.clock.runFor(500);
    const save = form.getByRole('button', { name: 'Save' });
    await expect(save).toBeEnabled();
    await save.click();
    await expect.poll(() => calls.find(call => call.method === 'PATCH')?.body, { message: 'no PATCH for the profile change' }).toMatchObject({ apiPort: 7100, profileName: 'Relay profile' });
    const lookups = requests.filter(call => call.includes('/gameservers/available'));
    expect(lookups, `saved port 7100 was looked up again: ${lookups.join(', ')}`).toEqual([]);
});

test('an available API port typed as 07100 is looked up and written as 7100', async ({ page }) => {
    const { calls } = await openServers(page, 'admin', { servers: offlineServers() }, editPath);
    const form = page.getByRole('form', { name: 'Edit Quaternary' });
    await expect(form.getByLabel('Server password', { exact: true })).toHaveValue('stored-pass');
    await form.getByLabel('API port', { exact: true }).fill('07100');
    const save = form.getByRole('button', { name: 'Save' });
    await expect(save).toBeEnabled();
    const names = calls.filter(call => call.path.startsWith('/gameservers/available')).map(call => new URL(`http://localhost${call.path}`).searchParams.get('name'));
    expect(names, `API port availability checked ${names.join(', ') || 'nothing'} instead of 7100`).toEqual(['7100']);
    await save.click();
    await expect.poll(() => calls.find(call => call.method === 'PATCH')?.body, { message: 'no PATCH for API port 07100' }).toMatchObject({ apiPort: 7100 });
});
