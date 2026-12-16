import { expect, test } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl } from '../mock-api';
import { openRequests } from './handlers';

test('a partial training update invalidates held records after the successful group', async ({ page }) => {
    const lookups: string[][] = [];
    const extra = [
        http.get(`${apiUrl}/accounts/training`, ({ request }) => {
            const ids = new URL(request.url).searchParams.getAll('ids');
            lookups.push(ids);
            return HttpResponse.json(ids.map(id => ({ id, trainings: id === 'ellingham' ? ['nv'] : [] })));
        }),
        http.patch(`${apiUrl}/accounts/training`, async ({ request }) => {
            const body = await request.json() as { accountIds: string[] };
            return body.accountIds.includes('dunmore') ? HttpResponse.json({ error: 'Dunmore failed', statusCode: 400 }, { status: 400 }) : new HttpResponse(null, { status: 200 });
        })
    ];
    await openRequests(page, {}, { extra });
    await page.getByRole('button', { name: 'New request' }).click();
    const dialog = page.getByRole('dialog', { name: 'New request' });
    await dialog.getByRole('tab', { name: 'Update training' }).click();
    for (const name of ['Pte.Ellingham.O', 'Pte.Dunmore.W']) {
        await dialog.getByRole('combobox', { name: 'Members' }).fill(name);
        await page.getByRole('option', { name }).click();
    }
    for (const name of ['Fast Rope Qualified', 'Night Vision']) {
        await dialog.getByRole('combobox', { name: 'Training' }).fill(name);
        await page.getByRole('option', { name }).click();
    }
    const combined = () => lookups.filter(ids => ids.includes('ellingham') && ids.includes('dunmore')).length;
    await expect.poll(combined).toBe(1);
    await dialog.locator('button[type=submit]').click();
    await expect.poll(combined).toBeGreaterThan(1);
});
