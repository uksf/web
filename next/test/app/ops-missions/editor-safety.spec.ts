import { expect, test } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl, mockApi } from '../mock-api';
import { opsData, opsHandlers, type Sent } from './handlers';

const iron = '/operations/campaigns/c-kestrel/operations/o-iron';

for (const endpoint of ['/gameservers', '/missions']) {
    for (const suffix of ['/missions/new', '/missions/m-iw3/edit']) {
        test(`mission editor blocks writes when ${endpoint} fails at ${suffix}`, async ({ page }) => {
            const sent: Sent[] = [];
            await mockApi(page, { role: 'admin', extra: [
                http.get(`${apiUrl}${endpoint}`, () => HttpResponse.json({ error: 'Unavailable' }, { status: 500 })),
                ...opsHandlers(opsData(), sent)
            ] });
            await page.goto(`${iron}${suffix}`);
            await expect(page.getByText('Mission editor choices failed to load')).toBeVisible();
            await expect(page.getByText(/\(missing\)/)).toHaveCount(0);
            await expect(page.getByRole('button', { name: /^(Save|Create)$/ })).toHaveCount(0);
            expect(sent.filter(item => item.method === 'PUT' || item.method === 'POST')).toEqual([]);
        });
    }
}

for (const [path, endpoint, action] of [
    ['/operations/campaigns/c-kestrel/edit', '/campaigns/c-kestrel/operations', 'Delete campaign'],
    ['/operations/campaigns/c-kestrel/edit', '/campaigns/c-kestrel/missions', 'Delete campaign'],
    [`${iron}/edit`, '/campaigns/c-kestrel/operations/o-iron/missions', 'Delete operation'],
    [`${iron}/edit`, '/intelpages', 'Delete operation']
] as const) {
    test(`delete warns when ${endpoint} cannot be counted`, async ({ page }) => {
        await mockApi(page, { role: 'admin', extra: [
            http.get(`${apiUrl}${endpoint}`, () => HttpResponse.json({ error: 'Unavailable' }, { status: 500 })),
            ...opsHandlers(opsData())
        ] });
        await page.goto(path);
        await page.getByRole('button', { name: action }).click();
        await expect(page.getByRole('dialog')).toContainText('could not be counted');
        await expect(page.getByRole('dialog')).not.toContainText('0 missions');
    });
}

test('a past campaign cannot be deleted', async ({ page }) => {
    await mockApi(page, { role: 'admin', extra: opsHandlers(opsData()) });
    await page.goto('/operations/campaigns/c-hollow/edit');
    await expect(page.getByText('Past campaigns cannot be deleted')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Delete campaign' })).toHaveCount(0);
});
