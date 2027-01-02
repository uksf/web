import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse, type RequestHandler } from 'msw';
import { mockInfo } from './info/info-mock';
import { apiUrl, mockApi } from './mock-api';
import { opsData, opsHandlers } from './ops-missions/handlers';
import { fixedNow, server, serversHandlers } from './ops-servers/servers-fixtures';

const notice = 'This page did not refresh. It may be out of date';

function failing(paths: string[]) {
    const state = { status: 0, failed: 0 };
    const handlers: RequestHandler[] = paths.map(path => http.get(`${apiUrl}${path}`, () => {
        if (!state.status) return undefined;
        state.failed += 1;
        return HttpResponse.json({ error: 'The API is restarting', statusCode: state.status, detailCode: 0, validation: null }, { status: state.status });
    }));
    return { state, handlers };
}

async function reconnect(page: Page) {
    await page.clock.fastForward(60_000);
    await page.evaluate(() => { window.dispatchEvent(new Event('offline')); window.dispatchEvent(new Event('online')); });
}

test('a failed background refresh keeps the campaign editor and its unsaved name', async ({ page }) => {
    const { state, handlers } = failing(['/campaigns/:id']);
    await page.clock.install();
    await mockApi(page, { role: 'admin', extra: [...handlers, ...opsHandlers(opsData())] });
    await page.goto('/operations/campaigns/c-kestrel/edit');
    const name = page.locator('input[value="Kestrel Ridge"]');
    await name.fill('Kestrel Ridge two');
    state.status = 503;
    await reconnect(page);
    await expect.poll(() => state.failed).toBeGreaterThan(0);
    await expect(page.getByText(notice)).toBeVisible();
    await expect(page.getByText('Campaign failed to load')).toHaveCount(0);
    await expect(page.locator('input[value="Kestrel Ridge two"]')).toBeVisible();
});

test('a campaign that was deleted elsewhere still shows as not found after a refresh', async ({ page }) => {
    const { state, handlers } = failing(['/campaigns/:id']);
    await page.clock.install();
    await mockApi(page, { role: 'admin', extra: [...handlers, ...opsHandlers(opsData())] });
    await page.goto('/operations/campaigns/c-kestrel/edit');
    await expect(page.locator('input[value="Kestrel Ridge"]')).toBeVisible();
    state.status = 404;
    await reconnect(page);
    await expect(page.getByText('Campaign not found')).toBeVisible();
});

test('a failed background refresh keeps a document open with its unsaved text', async ({ page }) => {
    const { state, handlers } = failing(['/docs/folders/:folder/documents/:document', '/docs/folders/:folder/documents/:document/content']);
    await page.clock.install();
    await mockInfo(page, 'admin', undefined, handlers);
    await page.goto('/information/docs?folder=f-medical&document=d-sop');
    await page.getByRole('button', { name: 'Edit' }).click();
    const editor = page.locator('.ql-editor');
    await editor.click();
    await page.keyboard.type('Unsaved words ');
    await expect(editor).toContainText('Unsaved words');
    state.status = 503;
    await reconnect(page);
    await expect.poll(() => state.failed).toBeGreaterThan(1);
    await expect(page.getByText(notice)).toBeVisible();
    await expect(editor).toContainText('Unsaved words');
    await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeVisible();
});

test('a failed background refresh keeps the server editor and its unsaved name', async ({ page }) => {
    const { state, handlers } = failing(['/gameservers', '/gameservers/disabled']);
    await page.clock.install({ time: fixedNow });
    await mockApi(page, { role: 'admin', extra: [...handlers, ...serversHandlers({}, [])] });
    await page.goto('/operations/servers?server=server-quaternary&edit=1');
    const name = page.getByLabel('Name', { exact: true });
    await name.fill('Renamed server');
    state.status = 503;
    await reconnect(page);
    await expect.poll(() => state.failed).toBeGreaterThan(1);
    await expect(page.getByText(notice)).toBeVisible();
    await expect(name).toHaveValue('Renamed server');
});

for (const [cause, status] of [['deleted elsewhere', 404], ['the reader lost access to', 403]] as const) test(`a document ${cause} keeps the unsaved text on screen`, async ({ page }) => {
    const { state, handlers } = failing(['/docs/folders/:folder/documents/:document', '/docs/folders/:folder/documents/:document/content']);
    await page.clock.install();
    await mockInfo(page, 'admin', undefined, handlers);
    await page.goto('/information/docs?folder=f-medical&document=d-sop');
    await page.getByRole('button', { name: 'Edit' }).click();
    const editor = page.locator('.ql-editor');
    await editor.click();
    await page.keyboard.type('Unsaved words ');
    state.status = status;
    await reconnect(page);
    await expect(page.getByText('You can no longer open this document')).toBeVisible();
    await expect(editor).toContainText('Unsaved words');
    await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeVisible();
});

test('a page that did not refresh says so, and Try again clears the notice', async ({ page }) => {
    const { state, handlers } = failing(['/campaigns/:id']);
    await page.clock.install();
    await mockApi(page, { role: 'admin', extra: [...handlers, ...opsHandlers(opsData())] });
    await page.goto('/operations/campaigns/c-kestrel/edit');
    await expect(page.locator('input[value="Kestrel Ridge"]')).toBeVisible();
    await expect(page.getByText(notice)).toHaveCount(0);
    state.status = 503;
    await reconnect(page);
    await expect(page.getByText(notice)).toBeVisible();
    expect((await page.locator('.app-stale .mi').boundingBox())!.width).toBe(20);
    state.status = 0;
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByText(notice)).toHaveCount(0);
});

test('server controls lock while the control state is unknown after a failed refresh', async ({ page }) => {
    const { state, handlers } = failing(['/gameservers/disabled']);
    const main = server(0, 'Main', { running: true, map: 'Chernarus', mission: 'kr_iron_wake_3', players: [] });
    Object.assign(main.status, { currentMissionSessionId: 'session-main' });
    await page.clock.install({ time: fixedNow });
    await mockApi(page, { role: 'member', claims: { 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role': ['SERVERS'] }, extra: [...handlers, ...serversHandlers({ servers: [main] }, [])] });
    await page.goto('/operations/servers?server=server-main');
    const stop = page.getByRole('button', { name: 'Stop', exact: true });
    await expect(stop).toBeEnabled();
    const tools = page.locator('.server-tools');
    await expect(tools.getByRole('button', { name: 'Stop all' })).toBeEnabled();
    await expect(tools.getByRole('button', { name: 'Upload missions' })).toBeEnabled();
    state.status = 503;
    await reconnect(page);
    await expect(page.getByText(notice)).toBeVisible();
    await expect(stop).toBeDisabled();
    await expect(tools.getByRole('button', { name: 'Stop all' })).toBeDisabled();
    await expect(tools.getByRole('button', { name: 'Upload missions' })).toBeDisabled();
});

test('opening a notification that the server does not clear raises no page error', async ({ page }) => {
    const errors: string[] = [];
    let refused = 0;
    page.on('pageerror', error => errors.push(String(error)));
    await mockApi(page, { role: 'member', extra: [http.post(`${apiUrl}/notifications/clear`, () => { refused += 1; return HttpResponse.json({ error: 'No' }, { status: 500 }); })] });
    await page.goto('/home');
    await page.getByRole('button', { name: /^Notifications/ }).click();
    await page.getByTestId('notification').getByRole('button', { name: /^Lt.Varley.M/ }).click();
    await expect.poll(() => refused).toBeGreaterThan(0);
    await page.evaluate(() => new Promise(done => setTimeout(done, 100)));
    expect(errors).toEqual([]);
});

test('notifications that did not refresh say so in the bell and not on the page', async ({ page }) => {
    const { state, handlers } = failing(['/notifications']);
    await page.clock.install();
    await mockApi(page, { role: 'member', extra: handlers });
    await page.goto('/home');
    const bell = page.getByRole('button', { name: /^Notifications/ });
    await expect(bell).toHaveAccessibleName('Notifications, 2 new');
    state.status = 503;
    await reconnect(page);
    await bell.click();
    await expect(page.getByText('Notifications did not refresh')).toBeVisible();
    await expect(page.getByTestId('notification')).toHaveCount(5);
    await expect(page.getByText(notice)).toHaveCount(0);
    state.status = 0;
    await page.getByRole('dialog', { name: 'Notifications' }).getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByText('Notifications did not refresh')).toHaveCount(0);
});
