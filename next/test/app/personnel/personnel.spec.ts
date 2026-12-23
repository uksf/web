import { expect, test, type Page } from '@playwright/test';
import { mockApi } from '../mock-api';
import { personnelMocks, type PersonnelData } from './personnel-mocks';

const roleClaim = 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role';
const nco = { [roleClaim]: ['NCO'] };

async function open(page: Page, path: string, options: { data?: PersonnelData; role?: 'member' | 'admin'; claims?: Record<string, unknown>; at?: string } = {}) {
    await page.clock.setFixedTime(new Date(options.at ?? '2026-10-28T10:00:00Z'));
    const mocks = personnelMocks(options.data);
    await mockApi(page, { role: options.role ?? 'admin', claims: options.claims, extra: mocks.handlers });
    await page.goto(path);
    return mocks.recorded;
}

test.describe('roster', () => {
    test('lists every member from GET /accounts/roster and links each row to the profile', async ({ page }) => {
        const recorded = await open(page, '/personnel/roster', { role: 'member' });
        const rows = page.getByTestId('personnel').locator('a.p1tr');
        await expect(rows).toHaveCount(20);
        await expect(rows.first()).toContainText('Ashworth, Robert');
        await expect(rows.first()).toContainText('Commanding Officer Sabre');
        await expect(rows.first()).toHaveAttribute('href', '/profile/acc-1');
        await expect(page.getByRole('img', { name: 'Ireland' }).first()).toBeVisible();
        expect(recorded.map(call => `${call.method} ${call.path}`)).toEqual(['GET /accounts/roster']);
        await expect(page.getByRole('navigation', { name: 'Personnel' }).getByRole('link')).toHaveText(['Roster', 'LOAs']);
    });

    test('shows a retryable failure', async ({ page }) => {
        await open(page, '/personnel/roster', { data: { roster: 'fail' } });
        await expect(page.getByText('The roster did not load')).toBeVisible();
        await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
    });

    test('stacks into cards on a phone', async ({ page }) => {
        await page.setViewportSize({ width: 375, height: 800 });
        await open(page, '/personnel/roster');
        await expect(page.locator('a.p1pr')).toHaveCount(20);
        await expect(page.locator('a.p1pr').first()).toContainText('Major · Commanding Officer Sabre');
    });
});

test.describe('LOAs', () => {
    test('requests the current, future and past lists with the Angular query', async ({ page }) => {
        const recorded = await open(page, '/personnel/loas');
        await expect(page.getByTestId('loa-gantt')).toContainText('Cpl.Whitlock.S');
        const loa = recorded.filter(call => call.path === '/loa');
        expect(loa.map(call => call.query)).toEqual(expect.arrayContaining([
            { page: '1', pageSize: '100', query: '', selectionMode: 'current', dateMode: 'all', viewMode: 'all' },
            { page: '1', pageSize: '100', query: '', selectionMode: 'future', dateMode: 'all', viewMode: 'all' },
            { page: '1', pageSize: '15', query: '', selectionMode: 'past', dateMode: 'all', viewMode: 'all' }
        ]));
        await expect(page.getByRole('region', { name: 'Past LOAs' })).toContainText('1 – 15 of 1,284');
    });

    test('filters after a debounce and turns and/or into the query operators', async ({ page }) => {
        const recorded = await open(page, '/personnel/loas');
        await expect(page.getByTestId('loa-gantt')).toBeVisible();
        await page.getByRole('searchbox', { name: 'Filter LOAs' }).fill('fenwick or okafor');
        await expect(page).toHaveURL(/filter=fenwick\+or\+okafor/);
        await expect.poll(() => recorded.some(call => call.query.query === 'fenwick||okafor')).toBe(true);
        await page.getByRole('searchbox', { name: 'Filter LOAs' }).fill('nobody');
        await expect(page.getByText('No current or future LOAs match nobody')).toBeVisible();
        await page.getByRole('button', { name: 'Clear filter' }).first().click();
        await expect(page.getByTestId('loa-gantt')).toContainText('Pte.Dunmore.W');
    });

    test('next op selects the coming Saturday and sends the date mode on the past list', async ({ page }) => {
        const recorded = await open(page, '/personnel/loas');
        await page.getByRole('combobox', { name: 'Dates' }).click();
        await page.getByRole('option', { name: 'Next op' }).click();
        await expect(page.getByText(/^Members · \d+ on leave for the next op$/)).toBeVisible();
        await expect.poll(() => recorded.some(call => call.query.selectionMode === 'past' && call.query.dateMode === 'nextOp')).toBe(true);
        await page.getByRole('combobox', { name: 'Dates' }).click();
        await page.getByRole('option', { name: 'Select date' }).click();
        await page.getByLabel('Select date').fill('2026-10-30');
        await expect(page.getByText(/^Members · \d+ on leave on 30 Oct$/)).toBeVisible();
        await expect.poll(() => recorded.some(call => call.query.selectedDate === '2026-10-30T00:00:00.000Z')).toBe(true);
    });

    test('shows the reason for a chain-of-command LOA and deletes after confirming', async ({ page }) => {
        const recorded = await open(page, '/personnel/loas', { role: 'member' });
        await expect(page.getByTestId('loa-gantt').getByRole('button', { name: 'Pte.Dunmore.W' })).toHaveCount(0);
        await page.getByRole('button', { name: 'Cpl.Whitlock.S' }).click();
        await expect(page.getByText('Away with work for the week, back for the Saturday op after next.')).toBeVisible();
        await page.getByRole('button', { name: 'Delete' }).click();
        await expect(page.getByText('Delete the LOA for Cpl.Whitlock.S?')).toBeVisible();
        await page.getByRole('button', { name: 'Delete LOA' }).click();
        await expect(page.getByTestId('loa-gantt')).not.toContainText('Cpl.Whitlock.S');
        expect(recorded.some(call => call.method === 'DELETE' && call.path === '/loa/l3')).toBe(true);
    });

    test('New LOA in the profile menu opens the New LOA dialog on the LOAs page', async ({ page }) => {
        await open(page, '/home', { role: 'member' });
        await page.getByRole('button', { name: 'Profile menu' }).click();
        await page.getByRole('menuitem', { name: /New LOA/ }).click();
        await expect(page).toHaveURL(/\/personnel\/loas$/);
        await expect(page.getByRole('dialog', { name: 'New LOA' })).toBeVisible();
    });

    test('New LOA posts the request with local day boundaries', async ({ page }) => {
        const recorded = await open(page, '/personnel/loas');
        await page.getByRole('button', { name: 'New LOA' }).click();
        const dialog = page.getByRole('dialog', { name: 'New LOA' });
        await dialog.getByLabel('Reason').fill('Half term');
        await dialog.getByLabel('Start date').fill('30/10/2026');
        await dialog.getByLabel('End date (inclusive)').fill('29/10/2026');
        await expect(dialog.getByText('End date cannot be before start date')).toBeVisible();
        await expect(dialog.getByRole('button', { name: 'Submit' })).toBeDisabled();
        await dialog.getByLabel('End date (inclusive)').fill('01/11/2026');
        await dialog.getByRole('button', { name: 'Submit' }).click();
        await expect(dialog).toHaveCount(0);
        const post = recorded.find(call => call.path === '/commandrequests/create/loa');
        expect(post?.body).toEqual({ reason: 'Half term', start: '2026-10-30T00:00:00.000Z', end: '2026-11-01T23:59:59.000Z', emergency: false, late: false });
    });

    test('a same-day LOA after noon on a training day is late and can be an emergency', async ({ page }) => {
        const recorded = await open(page, '/personnel/loas', { at: '2026-10-28T13:00:00Z' });
        await page.getByRole('button', { name: 'New LOA' }).click();
        const dialog = page.getByRole('dialog', { name: 'New LOA' });
        await dialog.getByLabel('Reason').fill('Called in to work');
        await dialog.getByLabel('Start date').fill('28/10/2026');
        await dialog.getByLabel('End date (inclusive)').fill('28/10/2026');
        await expect(dialog.getByText(/marked late/)).toBeVisible();
        await dialog.getByRole('checkbox', { name: 'Emergency' }).click();
        await dialog.getByRole('button', { name: 'Submit' }).click();
        await expect(dialog).toHaveCount(0);
        expect(recorded.find(call => call.path === '/commandrequests/create/loa')?.body).toMatchObject({ emergency: true, late: true });
    });

    test('keeps the dialog open and shows the API error when the request fails', async ({ page }) => {
        await open(page, '/personnel/loas', { data: { createLoa: { status: 400, error: 'An LOA already covers these dates' } } });
        await page.getByRole('button', { name: 'New LOA' }).click();
        const dialog = page.getByRole('dialog', { name: 'New LOA' });
        await dialog.getByLabel('Reason').fill('Away');
        await dialog.getByLabel('Start date').fill('30/10/2026');
        await dialog.getByLabel('End date (inclusive)').fill('30/10/2026');
        await dialog.getByRole('button', { name: 'Submit' }).click();
        await expect(page.getByText('An LOA already covers these dates')).toBeVisible();
        await expect(dialog).toBeVisible();
    });

    test('shows a failure state when the LOA list fails', async ({ page }) => {
        await open(page, '/personnel/loas', { data: { loas: 'fail' } });
        await expect(page.getByText('LOAs did not load')).toBeVisible();
    });

    test('draws a two-week strip on a phone', async ({ page }) => {
        await page.setViewportSize({ width: 375, height: 800 });
        await open(page, '/personnel/loas');
        await expect(page.getByTestId('loa-strips')).toContainText('Pte.Achebe.K');
        await expect(page.getByTestId('loa-gantt')).toHaveCount(0);
    });
});

test.describe('discharges', () => {
    test('lists discharges, filters by name and keeps the filter and page in the URL', async ({ page }) => {
        const recorded = await open(page, '/personnel/discharges');
        await expect(page.getByText('1 – 15 of 212')).toBeVisible();
        await page.getByRole('button', { name: 'Next page' }).click();
        await expect(page).toHaveURL(/page=1/);
        await expect(page.getByText('16 – 30 of 212')).toBeVisible();
        await page.getByRole('searchbox', { name: 'Filter discharges' }).fill('RUBEN');
        await expect(page).toHaveURL(/filter=RUBEN/);
        await expect(page.getByText('1 – 1 of 1')).toBeVisible();
        await page.getByRole('button', { name: /Ruben\.P/ }).click();
        await expect(page.getByText('Left to focus on studies')).toBeVisible();
        expect(recorded.filter(call => call.path === '/discharges')).toHaveLength(1);
    });

    test('opens the matching discharge from the filter in the URL', async ({ page }) => {
        await open(page, '/personnel/discharges?filter=Ruben');
        await expect(page.getByRole('button', { name: /Ruben\.P/ })).toHaveAttribute('aria-expanded', 'true');
        await expect(page.getByText('Inactive for 6 weeks with no LOA')).toBeVisible();
    });

    test('a PERSONNEL user reinstates directly', async ({ page }) => {
        const recorded = await open(page, '/personnel/discharges?filter=Hollins');
        await page.getByRole('button', { name: 'Reinstate', exact: true }).click();
        await expect(page.getByText('Has been reinstated once (Current Member)')).toBeVisible();
        expect(recorded.some(call => call.method === 'POST' && call.path === '/discharges/reinstate/dc-1')).toBe(true);
    });

    test('a user without PERSONNEL requests reinstatement, then the row shows the request', async ({ page }) => {
        const recorded = await open(page, '/personnel/discharges?filter=Hollins', { role: 'member', claims: nco });
        await expect(page.getByRole('button', { name: 'Reinstate', exact: true })).toHaveCount(0);
        await page.getByRole('button', { name: 'Request reinstate' }).click();
        const dialog = page.getByRole('dialog', { name: 'Reinstate Request' });
        await expect(dialog).toContainText('Hollins.B has 1 discharge and can rejoin 2 more times');
        await dialog.getByLabel('Reason').fill('Back from deployment');
        await dialog.getByRole('button', { name: 'Submit' }).click();
        await expect(page.getByText('Reinstate request created')).toBeVisible();
        const order = recorded.filter(call => call.path.startsWith('/commandrequests')).map(call => call.path);
        expect(order).toEqual(['/commandrequests/create/reinstate']);
        await expect(page).toHaveURL(/\/personnel\/discharges/);
        expect(recorded.find(call => call.path === '/commandrequests/create/reinstate')?.body).toEqual({ recipient: 'dacc-1', reason: 'Back from deployment' });
    });

    test('a member without DISCHARGES is sent away from the page', async ({ page }) => {
        await open(page, '/personnel/discharges', { role: 'member' });
        await expect(page).toHaveURL(/\/home$/);
    });

    test('the phone search field keeps its placeholder inside a one-line field', async ({ page }) => {
        await page.setViewportSize({ width: 375, height: 800 });
        await open(page, '/personnel/discharges');
        const field = page.getByRole('searchbox', { name: 'Filter discharges' });
        await expect(field).toHaveAttribute('placeholder', 'Filter by name');
        const [input, box] = await Promise.all([field.boundingBox(), page.locator('label.p1f').boundingBox()]);
        expect(input && box && input.y >= box.y && input.y + input.height <= box.y + box.height + 0.5).toBe(true);
        expect(box!.height).toBeLessThan(48);
    });
});
