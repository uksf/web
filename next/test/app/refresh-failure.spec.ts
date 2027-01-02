import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse, type RequestHandler } from 'msw';
import { mockInfo } from './info/info-mock';
import { apiUrl, mockApi } from './mock-api';
import { opsData, opsHandlers } from './ops-missions/handlers';
import { fixedNow, serversHandlers } from './ops-servers/servers-fixtures';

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
    await page.clock.runFor(1000);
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
    await page.clock.runFor(1000);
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
    await page.clock.runFor(1000);
    await expect(name).toHaveValue('Renamed server');
});
