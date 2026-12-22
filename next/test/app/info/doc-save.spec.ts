import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl } from '../mock-api';
import { infoState, mockInfo } from './info-mock';

const saved = JSON.stringify({ ops: [{ insert: 'Server saved this text.\n' }] });
const typed = ' Medics carry more.';

async function edit(page: Page) {
    await page.goto('/information/docs?folder=f-medical&document=d-sop');
    await page.getByRole('button', { name: 'Edit' }).click();
    const editor = page.locator('.ql-editor[contenteditable="true"]');
    await editor.click();
    await page.keyboard.press('Control+End');
    await page.keyboard.type(typed);
    return editor;
}

function reject(status: number, error: string) {
    return http.put(`${apiUrl}/docs/folders/:id/documents/:doc/content`, () => HttpResponse.json({ error, statusCode: status }, { status }));
}

test('a successful save shows the saved body', async ({ page }) => {
    await mockInfo(page, 'member', infoState(), [
        http.put(`${apiUrl}/docs/folders/:id/documents/:doc/content`, () => HttpResponse.json({ text: saved, lastUpdated: '2026-12-15T00:00:00Z' }))
    ]);
    await edit(page);
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByTestId('document')).toContainText('Server saved this text.');
    await expect(page.getByTestId('document')).not.toContainText('Medics carry more.');
    await expect(page.getByRole('button', { name: 'Edit' })).toBeVisible();
});

for (const [status, error] of [[409, 'Save was rejected'], [403, 'You cannot edit this document'], [500, 'The document was not saved']] as const) {
    test(`a ${status} save keeps the typed draft`, async ({ page }) => {
        await mockInfo(page, 'member', infoState(), [reject(status, error)]);
        const editor = await edit(page);
        await page.getByRole('button', { name: 'Save' }).click();
        await expect(page.getByText(error)).toBeVisible();
        await expect(editor).toContainText('Medics carry more.');
        await expect(page.getByRole('button', { name: 'Save' })).toBeVisible();
    });
}

test('a status 0 save keeps the typed draft', async ({ page }) => {
    await mockInfo(page, 'member');
    await page.route(`${apiUrl}/docs/folders/*/documents/*/content`, route => {
        if (route.request().method() === 'PUT') return route.abort('failed');
        return route.fallback();
    });
    const editor = await edit(page);
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Network error - unable to reach the server')).toBeVisible();
    await expect(editor).toContainText('Medics carry more.');
    await expect(page.getByRole('button', { name: 'Save' })).toBeVisible();
});

test('saving prevents edits until the submitted document is returned', async ({ page }) => {
    await mockInfo(page, 'member');
    let release: (() => void) | undefined;
    const pending = new Promise<void>(resolve => { release = resolve; });
    await page.route(`${apiUrl}/docs/folders/*/documents/*/content`, async route => {
        if (route.request().method() !== 'PUT') return route.fallback();
        await pending;
        await route.fulfill({ json: { text: saved, lastUpdated: '2026-12-15T00:00:00Z' } });
    });
    await edit(page);
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('.ql-editor')).toHaveAttribute('contenteditable', 'false');
    await expect(page.getByRole('button', { name: 'Save' })).toBeDisabled();
    release?.();
    await expect(page.getByTestId('document')).toContainText('Server saved this text.');
});

test('a reconnect retains the draft and submits its original version', async ({ page }) => {
    const state = infoState();
    let submitted: { newText: string; lastKnownUpdated: string } | undefined;
    await mockInfo(page, 'member', state, [http.put(`${apiUrl}/docs/folders/:id/documents/:doc/content`, async ({ request }) => {
        submitted = await request.json() as typeof submitted;
        return HttpResponse.json({ error: 'Document changed', statusCode: 409 }, { status: 409 });
    })]);
    let reads = 0;
    await page.route(`${apiUrl}/docs/folders/*/documents/*/content`, route => {
        if (route.request().method() === 'GET') reads++;
        return route.fallback();
    });
    const editor = await edit(page);
    const before = reads;
    state.docs.content['d-sop'] = { text: saved, lastUpdated: '2026-12-15T00:00:00Z' };
    await page.evaluate(() => { window.dispatchEvent(new Event('offline')); window.dispatchEvent(new Event('online')); });
    await expect.poll(() => reads).toBeGreaterThan(before);
    await expect(editor).toContainText('Medics carry more.');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Document changed')).toBeVisible();
    expect(submitted?.lastKnownUpdated).toBe('2026-12-11T10:00:00Z');
    expect(submitted?.newText).toContain('Medics carry more.');
    await expect(editor).toContainText('Medics carry more.');
});
