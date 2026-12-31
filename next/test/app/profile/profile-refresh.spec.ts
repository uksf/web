import { expect, test } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl } from '../mock-api';
import { commandHandlers, initialState, type Call } from '../command-org/command-mock';
import { requestHandlers, type Sent } from '../cmd-requests/handlers';
import { hartley, mockProfile, whitlock } from './profile-mock';

test('explicit own profile name change refreshes the shell snapshot', async ({ page }) => {
    let self = { ...hartley, id: 'self' };
    await mockProfile(page, { self, extra: [
        http.get(`${apiUrl}/accounts`, () => HttpResponse.json(self)),
        http.get(`${apiUrl}/accounts/self`, () => HttpResponse.json(self)),
        http.put(`${apiUrl}/accounts/name`, async ({ request }) => { const body = await request.json() as { firstName: string; lastName: string }; self = { ...self, firstname: body.firstName, lastname: body.lastName, displayName: 'SqnLdr.Newton.A' }; return new HttpResponse(null, { status: 200 }); })
    ] });
    await page.goto('/profile/self');
    await page.getByRole('button', { name: 'Change name' }).click();
    const dialog = page.getByRole('dialog', { name: 'Change name' });
    await dialog.getByLabel('First name').fill('Alice');
    await dialog.getByLabel('Last name').fill('Newton');
    await dialog.getByRole('button', { name: 'Change name' }).click();
    await expect(page.getByTestId('profile').getByRole('heading', { level: 1 })).toHaveText('Alice Newton');
    await expect(page.getByRole('button', { name: 'Profile menu' })).toContainText('SqnLdr.Newton.A');
    await page.getByRole('dialog', { name: 'Name changed' }).getByRole('button', { name: 'Close' }).click();
    await page.getByRole('button', { name: 'Profile menu' }).click();
    await expect(page.getByRole('menu')).toContainText('SqnLdr.Newton.A');
});

test('qualification mutation invalidates profile qualifications and training', async ({ page }) => {
    const state = initialState();
    const member = state.census.find(item => item.id === 'm-kowalski')!;
    let training = ['m1'];
    let trainingReads = 0;
    const calls: Call[] = [];
    await mockProfile(page, { role: 'admin', others: { [member.id]: { ...hartley, id: member.id, firstname: member.firstname, lastname: member.lastname } }, extra: [
        http.get(`${apiUrl}/accounts/:id/qualifications`, () => HttpResponse.json(member.qualifications)),
        http.get(`${apiUrl}/accounts/training`, () => { trainingReads++; return HttpResponse.json([{ id: member.id, trainings: training }]); }),
        http.get(`${apiUrl}/trainings`, () => HttpResponse.json([{ id: 'm1', name: 'Medical 1', categoryId: 'medical' }, { id: 'm2', name: 'Medical 2', categoryId: 'medical' }])),
        http.get(`${apiUrl}/training-categories`, () => HttpResponse.json([{ id: 'medical', name: 'Medical' }])),
        ...commandHandlers(state, calls)
    ] });
    await page.goto(`/profile/${member.id}`);
    await expect(page.getByLabel('Medical 1: held')).toBeVisible();
    await page.getByRole('link', { name: 'Command', exact: true }).first().click();
    await page.getByRole('link', { name: 'Members', exact: true }).first().click();
    await page.getByRole('textbox', { name: 'Search members' }).fill('Kowalski');
    const medic = page.getByTestId('member-detail').getByRole('switch', { name: 'Medic' });
    await expect(page.getByTestId('member-detail')).toContainText('Kowalski');
    await expect(medic).toHaveAttribute('aria-checked', 'false');
    training = ['m2'];
    await medic.click();
    await expect.poll(() => calls.filter(call => call.method === 'PUT').map(call => call.path)).toEqual(['/accounts/m-kowalski/qualifications']);
    await expect.poll(() => state.census.find(item => item.id === member.id)?.qualifications.medic).toBe(true);
    await expect(medic).toHaveAttribute('aria-checked', 'true');
    await expect(medic).toBeEnabled();
    await page.goBack();
    await page.goBack();
    await expect(page.getByLabel('Medical 2: held')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Training and qualifications' }).getByText('Medic', { exact: true })).toBeVisible();
    expect(trainingReads).toBeGreaterThan(1);
});

test('multi-member training update refreshes the member profile training', async ({ page }) => {
    let held = ['nv'];
    const sent: Sent[] = [];
    await mockProfile(page, { role: 'admin', others: { ellingham: { ...whitlock, id: 'ellingham', firstname: 'Owen', lastname: 'Ellingham' } }, extra: [
        http.get(`${apiUrl}/accounts/training`, ({ request }) => HttpResponse.json(new URL(request.url).searchParams.getAll('ids').map(id => ({ id, trainings: id === 'ellingham' ? held : [] })))),
        http.patch(`${apiUrl}/accounts/training`, async ({ request }) => { const body = await request.json() as { trainingIds: string[] }; held = [...held, ...body.trainingIds]; return new HttpResponse(null, { status: 200 }); }),
        ...requestHandlers(sent)
    ] });
    const training = page.getByRole('region', { name: 'Training and qualifications' });
    await page.goto('/profile/ellingham');
    await expect(training.getByText('Night Vision', { exact: true })).toBeVisible();
    await expect(training.getByText('Fast Rope Qualified', { exact: true })).toHaveCount(0);
    await page.getByRole('link', { name: 'Command', exact: true }).first().click();
    await page.getByRole('link', { name: 'Requests', exact: true }).first().click();
    await page.getByRole('button', { name: 'New request' }).click();
    const dialog = page.getByRole('dialog', { name: 'New request' });
    await dialog.getByRole('tab', { name: 'Update training' }).click();
    for (const [label, value] of [['Members', 'Pte.Ellingham.O'], ['Members', 'Pte.Dunmore.W'], ['Training', 'Fast Rope Qualified']]) {
        await dialog.getByRole('combobox', { name: label }).fill(value);
        await page.getByRole('option', { name: value }).click();
    }
    await dialog.locator('button[type=submit]').click();
    await expect(dialog).toHaveCount(0);
    await page.goBack();
    await expect(page).toHaveURL(/\/profile\/ellingham$/);
    await expect(training.getByText('Fast Rope Qualified', { exact: true })).toBeVisible();
});
