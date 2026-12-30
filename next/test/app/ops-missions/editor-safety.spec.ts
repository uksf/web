import { expect, test } from '@playwright/test';
import { delay, http, HttpResponse } from 'msw';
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

const iw3 = `${iron}/missions/m-iw3`;

test('mission delete says the intel count is unknown when the request fails', async ({ page }) => {
    await mockApi(page, { role: 'admin', extra: [
        http.get(`${apiUrl}/intelpages`, () => HttpResponse.json({ error: 'Unavailable' }, { status: 500 })),
        ...opsHandlers(opsData())
    ] });
    await page.goto(iw3);
    await page.getByRole('button', { name: 'Delete mission' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('could not be counted');
    await expect(dialog).not.toContainText('0 intel');
});

test('mission delete says the intel is being counted while the request is loading', async ({ page }) => {
    await mockApi(page, { role: 'admin', extra: [
        http.get(`${apiUrl}/intelpages`, async () => { await delay(8000); return HttpResponse.json([]); }),
        ...opsHandlers(opsData())
    ] });
    await page.goto(iw3);
    await page.getByRole('button', { name: 'Delete mission' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Counting what this deletes.');
    await expect(dialog).not.toContainText('0 intel');
});

test('mission delete opened right after adding intel waits for the new intel count', async ({ page }) => {
    const state = opsData();
    let release = () => {};
    const held = new Promise<void>(resolve => { release = resolve; });
    let created = false;
    await mockApi(page, { role: 'admin', extra: [
        http.post(`${apiUrl}/intelpages`, () => { created = true; state.intel.push({ ...state.intel[6], id: 'i-weather', title: 'Weather' }); return new HttpResponse(null, { status: 200 }); }),
        http.get(`${apiUrl}/intelpages`, async () => { if (created) await held; return undefined; }),
        ...opsHandlers(state)
    ] });
    await page.goto(iw3);
    await expect(page.getByText('LZ Wren approach photos')).toBeVisible();
    await page.getByRole('link', { name: 'Add intel' }).click();
    await page.getByLabel('Title').fill('Weather');
    await page.getByRole('button', { name: 'Create' }).click();
    await expect(page).toHaveURL(/m-iw3$/);
    await page.getByRole('button', { name: 'Delete mission' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Counting what this deletes.');
    await expect(dialog).not.toContainText('2 intel');
    release();
    await expect(dialog).toContainText('This deletes the WARNO and 3 intel pages');
});

test('phone operations tabs keep a left scroll affordance', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await mockApi(page, { role: 'admin', extra: opsHandlers(opsData()) });
    await page.goto('/operations/missions');
    await expect(page.getByRole('navigation', { name: 'Operations' }).locator('.tfd.l')).toBeAttached();
});

test('a past campaign cannot be deleted', async ({ page }) => {
    await mockApi(page, { role: 'admin', extra: opsHandlers(opsData()) });
    await page.goto('/operations/campaigns/c-hollow/edit');
    await expect(page.getByText('Past campaigns cannot be deleted')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Delete campaign' })).toHaveCount(0);
});
