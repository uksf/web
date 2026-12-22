import { expect, test } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl, mockApi } from '../mock-api';
import { archivedFiles } from './fixtures';
import { opsData, opsHandlers } from './handlers';

for (const width of [375, 1200]) {
    for (const path of ['/campaigns', '/campaigns/c-kestrel/missions']) {
        test(`file usage failure ${path} blocks deletion at ${width}px`, async ({ page }) => {
            await page.setViewportSize({ width, height: 800 });
            await mockApi(page, { role: 'admin', extra: [
                http.get(`${apiUrl}${path}`, () => HttpResponse.json({ error: 'Unavailable' }, { status: 500 })),
                ...opsHandlers(opsData())
            ] });
            await page.goto('/operations/missions');
            await expect(page.getByText('Mission usage failed to load')).toBeVisible();
            await expect(page.getByRole('button', { name: /Delete kr_iron_wake_3/ })).toHaveCount(0);
            await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
        });
    }
}

test('phone shows and dismisses upload validation reports', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await mockApi(page, { role: 'admin', extra: opsHandlers(opsData()) });
    await page.goto('/operations/missions');
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Upload' }).click();
    await (await chooser).setFiles({ name: 'kr_warn_1.Chernarus.pbo', mimeType: 'application/octet-stream', buffer: Buffer.from('a') });
    await expect(page.getByText('Missing respawn marker')).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'kr_warn_1.Chernarus.pbo' })).toHaveCSS('display', 'flex');
    await page.getByRole('button', { name: 'Dismiss the report for kr_warn_1.Chernarus.pbo' }).click();
    await expect(page.getByText('Missing respawn marker')).toHaveCount(0);
});

for (const width of [375, 1200]) {
    test(`upload report counts errors and warnings separately at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await mockApi(page, { role: 'admin', extra: opsHandlers(opsData()) });
        await page.goto('/operations/missions');
        const chooser = page.waitForEvent('filechooser');
        await page.getByRole('button', { name: /upload Upload/ }).click();
        await (await chooser).setFiles({ name: 'kr_err_1.Chernarus.pbo', mimeType: 'application/octet-stream', buffer: Buffer.from('a') });
        const report = page.getByRole('status').filter({ hasText: 'kr_err_1.Chernarus.pbo' });
        await expect(report).toContainText('Uploaded kr_err_1.Chernarus.pbo with 1 error and 1 warning');
        await expect(report.getByText('Mission has no playable units')).toBeVisible();
        await expect(report.getByText('Missing respawn marker')).toBeVisible();
        await page.getByRole('button', { name: 'Dismiss the report for kr_err_1.Chernarus.pbo' }).click();
        await expect(report).toHaveCount(0);
    });
}

test('restoring the only file on the last archived page returns to the previous page', async ({ page }) => {
    const state = opsData({ archived: archivedFiles(51) });
    await mockApi(page, { role: 'admin', extra: [
        http.post(`${apiUrl}/missions/:file/restore`, ({ params }) => {
            state.archived = state.archived.filter(item => item.path !== params.file);
            return HttpResponse.json(null);
        }),
        ...opsHandlers(state)
    ] });
    await page.goto('/operations/missions?view=archived&page=2');
    const rows = page.getByTestId('file-row');
    await expect(rows).toHaveCount(1);
    const last = (await rows.locator('.nm').first().textContent()) ?? '';
    await page.getByRole('button', { name: `Restore ${last}` }).click();
    await expect(rows).toHaveCount(50);
    await expect(page).toHaveURL(/view=archived$/);
});

test('out of range archived page returns to the last page', async ({ page }) => {
    await mockApi(page, { role: 'admin', extra: opsHandlers(opsData()) });
    await page.goto('/operations/missions?view=archived&page=5');
    await expect(page.getByTestId('file-row')).toHaveCount(14);
    await expect(page).toHaveURL(/view=archived$/);
});
