import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl } from '../mock-api';
import { commandHandlers, initialState, type Call } from '../command-org/command-mock';
import { requestHandlers, type Sent } from '../cmd-requests/handlers';
import { hartley, mockProfile, whitlock } from './profile-mock';

const catalogue = [
    http.get(`${apiUrl}/trainings`, () => HttpResponse.json([{ id: 'm1', name: 'Medical 1', categoryId: 'medical' }, { id: 'm2', name: 'Medical 2', categoryId: 'medical' }])),
    http.get(`${apiUrl}/training-categories`, () => HttpResponse.json([{ id: 'medical', name: 'Medical' }]))
];

async function backTo(page: Page, path: string) {
    for (let step = 0; step < 6 && !page.url().endsWith(path); step++) await page.goBack();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
}

test('a qualification saved after leaving Members still refreshes the profile', async ({ page }) => {
    const state = initialState();
    const member = state.census.find(item => item.id === 'm-kowalski')!;
    let training = ['m1'];
    let releasePut: () => void = () => {};
    const gate = new Promise<void>(resolve => { releasePut = resolve; });
    await mockProfile(page, { role: 'admin', others: { [member.id]: { ...hartley, id: member.id, firstname: member.firstname, lastname: member.lastname } }, extra: [
        http.get(`${apiUrl}/accounts/:id/qualifications`, () => HttpResponse.json(member.qualifications)),
        http.get(`${apiUrl}/accounts/training`, () => HttpResponse.json([{ id: member.id, trainings: training }])),
        http.put(`${apiUrl}/accounts/:id/qualifications`, async ({ params, request }) => {
            await gate;
            if (params.id !== member.id) return new HttpResponse(null, { status: 404 });
            member.qualifications = await request.json() as typeof member.qualifications;
            training = ['m2'];
            return new HttpResponse(null, { status: 200 });
        }),
        ...catalogue,
        ...commandHandlers(state, [])
    ] });
    await page.goto(`/profile/${member.id}`);
    await expect(page.getByLabel('Medical 1: held')).toBeVisible();
    await page.getByRole('link', { name: 'Command', exact: true }).first().click();
    await page.getByRole('link', { name: 'Members', exact: true }).first().click();
    await page.getByRole('textbox', { name: 'Search members' }).fill('Kowalski');
    await expect(page.getByTestId('member-detail')).toContainText('Kowalski');
    const medic = page.getByTestId('member-detail').getByRole('switch', { name: 'Medic' });
    await expect(medic).toHaveAttribute('aria-checked', 'false');
    const started = page.waitForRequest(request => request.method() === 'PUT' && request.url().includes('/qualifications'));
    await medic.click();
    await started;
    await page.getByRole('link', { name: 'Home', exact: true }).first().click();
    await expect(page).toHaveURL(/\/home/);
    releasePut();
    await expect.poll(() => member.qualifications.medic).toBe(true);
    await backTo(page, `/profile/${member.id}`);
    await expect(page.getByLabel('Medical 2: held')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Training and qualifications' }).getByText('Medic', { exact: true })).toBeVisible();
});

test('a successful training update refreshes that profile when another member fails', async ({ page }) => {
    let held = ['nv'];
    const sent: Sent[] = [];
    const patches: { accountIds: string[] }[] = [];
    await mockProfile(page, { role: 'admin', others: { ellingham: { ...whitlock, id: 'ellingham', firstname: 'Owen', lastname: 'Ellingham' } }, extra: [
        http.get(`${apiUrl}/accounts/training`, ({ request }) => HttpResponse.json(new URL(request.url).searchParams.getAll('ids').map(id => ({ id, trainings: id === 'ellingham' ? held : [] })))),
        http.patch(`${apiUrl}/accounts/training`, async ({ request }) => {
            const body = await request.json() as { accountIds: string[]; trainingIds: string[] };
            patches.push(body);
            if (body.accountIds.includes('dunmore')) return HttpResponse.json({ error: 'Training was updated by someone else', statusCode: 409, detailCode: 0, validation: { reports: [] } }, { status: 409 });
            held = [...held, ...body.trainingIds];
            return new HttpResponse(null, { status: 200 });
        }),
        ...requestHandlers(sent)
    ] });
    await page.goto('/profile/ellingham');
    await expect(page.getByRole('region', { name: 'Training and qualifications' }).getByText('Night Vision', { exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Command', exact: true }).first().click();
    await page.getByRole('link', { name: 'Requests', exact: true }).first().click();
    await page.getByRole('button', { name: 'New request' }).click();
    const dialog = page.getByRole('dialog', { name: 'New request' });
    await dialog.getByRole('tab', { name: 'Update training' }).click();
    for (const [label, value] of [['Members', 'Pte.Ellingham.O'], ['Members', 'Pte.Dunmore.W'], ['Training', 'Fast Rope Qualified'], ['Training', 'Night Vision']]) {
        await dialog.getByRole('combobox', { name: label }).fill(value);
        await page.getByRole('option', { name: value }).click();
    }
    await dialog.getByRole('heading', { name: 'New request' }).click();
    await dialog.locator('button[type=submit]').click();
    const error = page.getByRole('dialog', { name: 'Training was updated by someone else' });
    await expect(error).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(error).toHaveCount(0);
    if (await dialog.count()) await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
    expect(patches.filter(body => body.accountIds.includes('dunmore'))).toHaveLength(1);
    await backTo(page, '/profile/ellingham');
    await expect(page.getByRole('region', { name: 'Training and qualifications' }).getByText('Fast Rope Qualified', { exact: true })).toBeVisible();
});

test('a late profile read cannot replace the value saved after leaving', async ({ page }) => {
    const state = initialState();
    const member = state.census.find(item => item.id === 'm-kowalski')!;
    let training = ['m1'];
    let releaseOld: () => void = () => {};
    const gate = new Promise<void>(resolve => { releaseOld = resolve; });
    let qualificationReads = 0;
    const calls: Call[] = [];
    await mockProfile(page, { role: 'admin', others: { [member.id]: { ...hartley, id: member.id, firstname: member.firstname, lastname: member.lastname } }, extra: [
        http.get(`${apiUrl}/accounts/:id/qualifications`, async () => {
            qualificationReads++;
            if (qualificationReads === 1) {
                const stale = { ...member.qualifications };
                await gate;
                return HttpResponse.json(stale);
            }
            return HttpResponse.json(member.qualifications);
        }),
        http.get(`${apiUrl}/accounts/training`, () => HttpResponse.json([{ id: member.id, trainings: training }])),
        ...catalogue,
        ...commandHandlers(state, calls)
    ] });
    const started = page.waitForRequest(request => request.method() === 'GET' && request.url().includes(`/accounts/${member.id}/qualifications`));
    await page.goto(`/profile/${member.id}`);
    await started;
    await page.getByRole('link', { name: 'Command', exact: true }).first().click();
    await page.getByRole('link', { name: 'Members', exact: true }).first().click();
    await page.getByRole('textbox', { name: 'Search members' }).fill('Kowalski');
    await expect(page.getByTestId('member-detail')).toContainText('Kowalski');
    const medic = page.getByTestId('member-detail').getByRole('switch', { name: 'Medic' });
    await expect(medic).toHaveAttribute('aria-checked', 'false');
    training = ['m2'];
    const saved = page.waitForResponse(response => response.request().method() === 'PUT' && response.url().includes('/qualifications'));
    await medic.click();
    await saved;
    await expect(medic).toHaveAttribute('aria-checked', 'true');
    await expect.poll(() => member.qualifications.medic).toBe(true);
    releaseOld();
    await page.waitForResponse(response => response.url().includes(`/accounts/${member.id}/qualifications`) && response.request().method() === 'GET', { timeout: 2000 }).catch(() => undefined);
    await backTo(page, `/profile/${member.id}`);
    await expect(page.getByRole('region', { name: 'Training and qualifications' }).getByText('Medic', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Medical 2: held')).toBeVisible();
});

test('one attendance night reads night, and zero or several read nights', async ({ page }) => {
    const attendance = [{ week: '2026-10-12', nights: 0 }, { week: '2026-10-19', nights: 1 }, { week: '2026-10-26', nights: 2 }];
    const inField = { accuracyPercent: null, onFootMetres: 84000, flownMetres: null, timesWounded: 1, timesUnconscious: 0, explosivesPlaced: 0 };
    const deployment = { operations: 12, fieldHours: 42.5, lastDeployed: '2026-10-31T12:00:00Z', mostPlayedMap: 'Altis', attendance, inField };
    await mockProfile(page, { role: 'member', extra: [http.get(`${apiUrl}/accounts/:id/deployments`, () => HttpResponse.json(deployment))] });
    await page.goto('/profile');
    const weeks = page.locator('.deployment-weeks span');
    await expect(weeks).toHaveCount(3);
    await expect(weeks.nth(0)).toHaveAttribute('title', '2026-10-12: 0 nights');
    await expect(weeks.nth(0)).toHaveAttribute('aria-label', '2026-10-12: 0 nights');
    await expect(weeks.nth(1)).toHaveAttribute('title', '2026-10-19: 1 night');
    await expect(weeks.nth(1)).toHaveAttribute('aria-label', '2026-10-19: 1 night');
    await expect(weeks.nth(2)).toHaveAttribute('title', '2026-10-26: 2 nights');
    await expect(weeks.nth(2)).toHaveAttribute('aria-label', '2026-10-26: 2 nights');
});
