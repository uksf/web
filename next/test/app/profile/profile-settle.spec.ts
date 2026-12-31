import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl } from '../mock-api';
import { requestHandlers } from '../cmd-requests/handlers';
import { commandHandlers, initialState } from '../command-org/command-mock';
import { hartley, mockProfile, whitlock } from './profile-mock';

function held() {
    let open = () => {};
    const gate = new Promise<void>(resolve => { open = resolve; });
    return { gate, release: () => open() };
}

async function backTo(page: Page, path: string) {
    for (let step = 0; step < 6 && !page.url().endsWith(path); step++) await page.goBack();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
}

async function openSection(page: Page, section: string, tab: string) {
    await page.getByRole('link', { name: section, exact: true }).first().click();
    const root = section === 'Command' ? '/command' : '/personnel';
    await page.locator(`a[href="${root}/${tab.toLowerCase()}"]`).first().click();
}

async function leave(page: Page) {
    await page.getByRole('link', { name: 'Home', exact: true }).first().click();
    await expect(page).toHaveURL(/\/home$/);
}

test('a name change still updates Profile after the dialog closes', async ({ page }) => {
    const lock = held();
    let self = { ...hartley, id: 'self' };
    await mockProfile(page, { self, extra: [
        http.get(`${apiUrl}/accounts`, () => HttpResponse.json(self)),
        http.put(`${apiUrl}/accounts/name`, async ({ request }) => {
            await lock.gate;
            const body = await request.json() as { firstName: string; lastName: string };
            self = { ...self, firstname: body.firstName, lastname: body.lastName, displayName: 'SqnLdr.Newton.A' };
            return new HttpResponse(null, { status: 200 });
        })
    ] });
    await page.goto('/profile');
    await expect(page.getByTestId('profile').getByRole('heading', { level: 1 })).toHaveText('James Hartley');
    await page.getByRole('button', { name: 'Change name' }).click();
    const dialog = page.getByRole('dialog', { name: 'Change name' });
    await dialog.getByLabel('First name').fill('Alice');
    await dialog.getByLabel('Last name').fill('Newton');
    const started = page.waitForRequest(request => request.method() === 'PUT' && request.url().includes('/accounts/name'));
    await dialog.getByRole('button', { name: 'Change name' }).click();
    await started;
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    lock.release();
    await expect(page.getByTestId('profile').getByRole('heading', { level: 1 })).toHaveText('Alice Newton');
    await expect(page.getByRole('button', { name: 'Profile menu' })).toContainText('SqnLdr.Newton.A');
});

test('a password change still logs out after the dialog closes', async ({ page }) => {
    const lock = held();
    await mockProfile(page, { extra: [
        http.put(`${apiUrl}/accounts/password`, async () => { await lock.gate; return new HttpResponse(null, { status: 200 }); })
    ] });
    await page.goto('/profile');
    await page.getByRole('button', { name: 'Change', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Change password' });
    await dialog.getByRole('textbox', { name: 'Current password', exact: true }).fill('old-horse');
    await dialog.getByRole('textbox', { name: 'New password', exact: true }).fill('correct-horse');
    await dialog.getByRole('textbox', { name: 'Confirm new password', exact: true }).fill('correct-horse');
    const started = page.waitForRequest(request => request.method() === 'PUT' && request.url().includes('/accounts/password'));
    await dialog.getByRole('button', { name: 'Change password' }).click();
    await started;
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    lock.release();
    await expect(page).toHaveURL(/\/login$/);
});

test('an LOA created after leaving Personnel still appears on Profile', async ({ page }) => {
    const lock = held();
    let reason = '';
    const loa = () => reason ? [{ id: 'new', name: 'SqnLdr.Hartley.J', start: '2026-12-10T00:00:00Z', end: '2026-12-12T00:00:00Z', reason, inChainOfCommand: true, state: 1 }] : [];
    await page.clock.setFixedTime(new Date('2026-11-04T12:00:00Z'));
    await mockProfile(page, { futureLoas: [], currentLoas: [], extra: [
        http.get(`${apiUrl}/loa`, () => HttpResponse.json({ totalCount: loa().length, data: loa() })),
        http.post(`${apiUrl}/commandrequests/create/loa`, async () => { await lock.gate; reason = 'Family wedding'; return new HttpResponse(null, { status: 200 }); })
    ] });
    await page.goto('/profile');
    await expect(page.getByRole('region', { name: 'Leave' })).toContainText('Not on leave');
    await openSection(page, 'Personnel', 'LOAs');
    await page.getByRole('button', { name: 'New LOA' }).click();
    const dialog = page.getByRole('dialog', { name: 'New LOA' });
    await dialog.getByLabel('Reason').fill('Family wedding');
    await dialog.getByLabel('Start date').fill('10/12/2026');
    await dialog.getByLabel('End date (inclusive)').fill('12/12/2026');
    const started = page.waitForRequest(request => request.method() === 'POST' && request.url().includes('/commandrequests/create/loa'));
    await dialog.getByRole('button', { name: 'Submit' }).click();
    await started;
    await page.keyboard.press('Escape');
    await leave(page);
    lock.release();
    await backTo(page, '/profile');
    await expect(page.getByRole('region', { name: 'Leave' })).toContainText('Family wedding');
});

test('an approved LOA still updates Profile after leaving Command Requests', async ({ page }) => {
    const lock = held();
    let approved = false;
    const request = {
        data: { id: 'loa-1', type: 'Loa', displayRecipient: 'Cpl.Whitlock.S', displayFrom: '2026-12-10', displayValue: '2026-12-12', reason: 'Weekend away', dateCreated: '2026-11-28T14:23:00Z', displayRequester: 'Cpl.Whitlock.S', recipient: 'member-2' },
        displayReason: 'Weekend away', displayType: 'LOA', iconKey: 'icon', colorKey: 'loa', canOverride: false,
        reviews: [{ id: 'member-1', name: 'SqnLdr.Hartley.J', state: 2 }]
    };
    const rows = () => approved ? [{ id: 'new', name: 'Cpl.Whitlock.S', start: '2026-12-10T00:00:00Z', end: '2026-12-12T00:00:00Z', reason: 'Weekend away', inChainOfCommand: true, state: 1 }] : [];
    await mockProfile(page, { role: 'admin', futureLoas: [], currentLoas: [], extra: [
        http.get(`${apiUrl}/loa`, () => HttpResponse.json({ totalCount: rows().length, data: rows() })),
        http.patch(`${apiUrl}/commandrequests/:id`, async () => { await lock.gate; approved = true; return new HttpResponse(null, { status: 200 }); }),
        ...requestHandlers([], { mine: [request], other: [] })
    ] });
    await page.goto('/profile/member-2');
    await expect(page.getByRole('region', { name: 'Leave' })).toContainText('Not on leave');
    await openSection(page, 'Command', 'Requests');
    const started = page.waitForRequest(requestItem => requestItem.method() === 'PATCH' && requestItem.url().includes('/commandrequests/loa-1'));
    await page.getByRole('button', { name: 'Approve' }).click();
    await started;
    await leave(page);
    lock.release();
    await backTo(page, '/profile/member-2');
    await expect(page.getByRole('region', { name: 'Leave' })).toContainText('Weekend away');
});

test('a unit callsign saved after leaving Units still updates Profile', async ({ page }) => {
    const lock = held();
    let callsign = 'Kestrel';
    const state = initialState();
    await mockProfile(page, { role: 'admin', others: { 'member-2': { ...whitlock, unitAssignment: 'Air Troop' } }, extra: [
        http.get(`${apiUrl}/units`, ({ request }) => {
            const params = new URL(request.url).searchParams;
            if (!params.get('accountId')) return undefined;
            return HttpResponse.json([{ name: 'Air Troop', callsign }]);
        }),
        http.put(`${apiUrl}/units/:id`, async () => { await lock.gate; callsign = 'HAWK'; return new HttpResponse(null, { status: 200 }); }),
        ...commandHandlers(state, [])
    ] });
    await page.goto('/profile/member-2');
    await expect(page.getByRole('region', { name: 'Current posting' })).toContainText('Kestrel');
    await openSection(page, 'Command', 'Units');
    await page.getByRole('button', { name: 'Air Troop', exact: true }).click();
    const form = page.getByRole('form', { name: 'Edit Air Troop' });
    await form.getByLabel('Callsign').fill('HAWK');
    const started = page.waitForRequest(request => request.method() === 'PUT' && request.url().includes('/units/'));
    await form.getByRole('button', { name: 'Save' }).click();
    await started;
    await leave(page);
    lock.release();
    await backTo(page, '/profile/member-2');
    await expect(page.getByRole('region', { name: 'Current posting' })).toContainText('HAWK');
});

test('connecting Steam refreshes deployments after the callback leaves', async ({ page }) => {
    const lock = held();
    let operations = 0;
    const deployment = () => ({ operations, fieldHours: operations ? 12 : null, lastDeployed: operations ? '2026-10-01T00:00:00Z' : null, mostPlayedMap: operations ? 'Altis' : null, attendance: [], inField: { accuracyPercent: null, onFootMetres: 0, flownMetres: null, timesWounded: 0, timesUnconscious: 0, explosivesPlaced: 0 } });
    await mockProfile(page, { extra: [
        http.get(`${apiUrl}/accounts/:id/deployments`, () => HttpResponse.json(deployment())),
        http.post(`${apiUrl}/steamcode/:id`, async () => { await lock.gate; operations = 4; return new HttpResponse(null, { status: 200 }); })
    ] });
    await page.goto('/profile');
    await expect(page.getByRole('region', { name: 'Deployments' })).toContainText('No deployments recorded');
    const started = page.waitForRequest(request => request.method() === 'POST' && request.url().includes('/steamcode/'));
    await page.evaluate(() => {
        window.history.pushState({}, '', '/profile?steamid=76561198000000099&validation=code');
        window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await started;
    lock.release();
    await expect(page.getByRole('region', { name: 'Deployments' })).toContainText('4');
    await expect(page.getByRole('region', { name: 'Deployments' })).toContainText('Altis');
});

test('a reinstatement still updates Profile after leaving Discharges', async ({ page }) => {
    const lock = held();
    let person = { ...whitlock, id: 'member-3', membershipState: 3, rank: '', unitAssignment: '', roleAssignment: '' };
    const row = { id: 'd1', accountId: 'member-3', name: 'Sam Whitlock', reinstated: false, requestExists: false, discharges: [{ id: 'x', timestamp: '2026-06-12T12:00:00Z', rank: 'Corporal', unit: 'Air Troop', role: 'Rifleman', dischargedBy: 'Maj.Ashworth.R', reason: 'Inactive' }] };
    await mockProfile(page, { role: 'admin', others: { 'member-3': person }, extra: [
        http.get(`${apiUrl}/accounts/member-3`, () => HttpResponse.json(person)),
        http.get(`${apiUrl}/discharges`, () => HttpResponse.json([row])),
        http.post(`${apiUrl}/discharges/reinstate/:id`, async () => {
            await lock.gate;
            person = { ...whitlock, id: 'member-3' };
            return HttpResponse.json([{ ...row, reinstated: true }]);
        })
    ] });
    await page.goto('/profile/member-3');
    await expect(page.getByTestId('profile-band')).toContainText('Discharged');
    await openSection(page, 'Personnel', 'Discharges');
    await page.getByRole('button', { name: /Sam Whitlock/ }).click();
    const started = page.waitForRequest(request => request.method() === 'POST' && request.url().includes('/discharges/reinstate/'));
    await page.getByRole('button', { name: 'Reinstate', exact: true }).click();
    await started;
    await backTo(page, '/profile/member-3');
    await expect(page.getByTestId('profile-band')).toContainText('Discharged');
    lock.release();
    await expect(page.getByTestId('profile-band')).toContainText('Corporal');
    await expect(page.getByTestId('profile-band')).not.toContainText('Discharged');
});

test('a training rename still updates Profile after leaving the catalogue', async ({ page }) => {
    const lock = held();
    let name = 'Medical 1';
    const catalogue = () => [{ id: 'm1', name, teamspeakGroup: '1', categoryId: 'medical' }];
    await mockProfile(page, { role: 'admin', others: { 'member-2': whitlock }, extra: [
        http.get(`${apiUrl}/accounts/training`, () => HttpResponse.json([{ id: 'member-2', trainings: ['m1'] }])),
        http.get(`${apiUrl}/trainings`, () => HttpResponse.json(catalogue())),
        http.get(`${apiUrl}/training-categories`, () => HttpResponse.json([{ id: 'medical', name: 'Medical' }])),
        http.get(`${apiUrl}/trainings/check-unique`, () => HttpResponse.json(true)),
        http.patch(`${apiUrl}/trainings`, async () => { await lock.gate; name = 'Combat Medic'; return HttpResponse.json(catalogue()); }),
        http.get(`${apiUrl}/command/members`, () => HttpResponse.json({ data: [], totalCount: 0 }))
    ] });
    await page.goto('/profile/member-2');
    await expect(page.getByRole('region', { name: 'Training and qualifications' })).toContainText('Medical 1');
    await openSection(page, 'Command', 'Training');
    await page.getByRole('button', { name: 'Edit Medical 1', exact: true }).click();
    const form = page.getByRole('form', { name: 'Edit Medical 1' });
    await form.getByLabel('Training', { exact: true }).fill('Combat Medic');
    const started = page.waitForRequest(request => request.method() === 'PATCH' && request.url().endsWith('/trainings'));
    await form.getByRole('button', { name: 'Save' }).click();
    await started;
    await leave(page);
    lock.release();
    await backTo(page, '/profile/member-2');
    await expect(page.getByRole('region', { name: 'Training and qualifications' })).toContainText('Combat Medic');
});
