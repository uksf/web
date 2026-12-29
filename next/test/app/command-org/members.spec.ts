import { expect, test } from '@playwright/test';
import { memberName } from '../../../src/app/pages/command-org/types';
import { census } from './fixtures';
import { initialState, mockCommand, requestAccounts } from './command-mock';

const memberCalls = (calls: { method: string; path: string; search: string }[]) => calls.filter(call => call.method === 'GET' && call.path === '/command/members' && !call.search.includes('pageSize=1000')).map(call => Object.fromEntries(new URLSearchParams(call.search)));

test('members load a page from the API, the first member opens, and paging asks for the next page', async ({ page }) => {
    const { calls } = await mockCommand(page);
    await page.setViewportSize({ width: 1440, height: 1200 });
    await page.goto('/command/members');
    await expect(page.getByTestId('member-row')).toHaveCount(15);
    await expect(page.getByText(`1 – 15 of ${census.length}`)).toBeVisible();
    await expect(page.getByTestId('member-detail')).toContainText('Abernethy');
    expect(memberCalls(calls)[0]).toEqual({ page: '1', pageSize: '15', query: '', sortMode: 'Rank', sortDirection: '1', viewMode: 'All' });
    await page.getByRole('button', { name: 'Next page' }).click();
    await expect(page).toHaveURL(/page=1/);
    await expect(page.getByText(`16 – 30 of ${census.length}`)).toBeVisible();
    await expect.poll(() => memberCalls(calls).at(-1)?.page).toBe('2');
});

test('search, view mode and sort go to the API and the URL', async ({ page }) => {
    const { calls } = await mockCommand(page);
    await page.goto('/command/members');
    await page.getByRole('textbox', { name: 'Search members' }).fill('medic and boat');
    await expect(page.getByTestId('member-row')).toHaveCount(1);
    await expect(page.getByTestId('member-row')).toContainText('Fairbairn');
    await expect.poll(() => memberCalls(calls).at(-1)?.query).toBe('medic&&boat');
    await expect(page).toHaveURL(/filter=medic\+and\+boat/);
    await page.getByRole('textbox', { name: 'Search members' }).fill('');
    await page.getByRole('button', { name: 'My CoC' }).click();
    await expect(page.getByTestId('member-row')).toHaveCount(4);
    await expect.poll(() => memberCalls(calls).at(-1)?.viewMode).toBe('Coc');
    await page.getByRole('combobox', { name: 'Sort members' }).click();
    await page.getByRole('option', { name: 'Name (A - Z)' }).click();
    await expect(page).toHaveURL(/sort=name/);
    await expect.poll(() => memberCalls(calls).at(-1)).toMatchObject({ sortMode: 'Name', sortDirection: '1', viewMode: 'Coc' });
});

test('a qualification switch saves straight away with PUT', async ({ page }) => {
    const { writes, state } = await mockCommand(page);
    await page.goto('/command/members?member=m-kowalski');
    const detail = page.getByTestId('member-detail');
    await expect(detail).toContainText('Kowalski');
    const medic = detail.getByRole('switch', { name: 'Medic' });
    await expect(medic).toHaveAttribute('aria-checked', 'false');
    await medic.click();
    await expect(medic).toHaveAttribute('aria-checked', 'true');
    await expect.poll(() => writes()).toEqual([{ method: 'PUT', path: '/accounts/m-kowalski/qualifications', body: { medic: true, engineer: true } }]);
    expect(state.census.find(member => member.id === 'm-kowalski')?.qualifications.medic).toBe(true);
});

test('a refused qualification change flips back and shows the API error', async ({ page }) => {
    const { state } = await mockCommand(page);
    state.failing.push('PUT /accounts/m-kowalski/qualifications');
    await page.goto('/command/members?member=m-kowalski');
    const engineer = page.getByTestId('member-detail').getByRole('switch', { name: 'Engineer' });
    await engineer.click();
    await expect(page.getByText('The API refused the change')).toBeVisible();
    await expect(engineer).toHaveAttribute('aria-checked', 'true');
});

const memberButtons: [button: string | RegExp, tab: string, recipient: 'chips' | 'select'][] = [
    [/^Rank/, 'Promote or demote', 'chips'],
    [/^Role/, 'Assign role', 'chips'],
    [/^Unit/, 'Transfer', 'chips'],
    ['Change', 'Medic attachment', 'select'],
    ['Add or remove', 'Update training', 'chips']
];

test('an SFM medic shows their troop attachment and each request button opens its New request form for that member', async ({ page }) => {
    const state = initialState();
    await mockCommand(page, { state, extra: requestAccounts(state) });
    await page.goto('/command/members?member=m-holloway');
    const detail = page.getByTestId('member-detail');
    await expect(detail).toContainText('Attached to Boat Troop');
    await expect(detail.getByRole('img', { name: 'Netherlands' })).toBeVisible();
    const holloway = census.find(member => member.id === 'm-holloway')!;
    const name = memberName(holloway);
    const dialog = page.getByRole('dialog', { name: 'New request' });
    for (const [button, tab, recipient] of memberButtons) {
        await detail.getByRole('button', { name: button }).click();
        await expect(dialog.getByRole('tab', { selected: true })).toHaveText(new RegExp(tab));
        if (recipient === 'chips') await expect(dialog.getByRole('button', { name: `Remove ${name}` })).toBeVisible();
        else await expect(dialog.getByRole('combobox', { name: 'Recipient', exact: true })).toHaveValue(name);
        const current = { 'Promote or demote': ['New rank', holloway.rankObject!.name], 'Medic attachment': ['Troop', 'Boat Troop'] }[tab];
        if (current) {
            await dialog.getByRole('combobox', { name: current[0], exact: true }).click();
            await expect(dialog.getByRole('option', { name: current[1] }).and(dialog.locator('[aria-disabled=true]'))).toHaveText(new RegExp(`^${current[1]} Current`));
            await dialog.getByRole('combobox', { name: current[0], exact: true }).press('Escape');
        }
        await dialog.getByRole('button', { name: 'Cancel' }).click();
        await expect(dialog).toHaveCount(0);
    }
});

test('grouping by unit asks for every member and groups them under the combat tree', async ({ page }) => {
    const { calls } = await mockCommand(page);
    await page.goto('/command/members?group=true');
    const boat = page.getByRole('button', { name: /^Boat Troop/ });
    await expect(boat).toHaveAttribute('aria-expanded', 'true');
    expect(memberCalls(calls).at(-1)).toMatchObject({ page: '1', pageSize: '500' });
    await expect(page.getByTestId('member-row').filter({ hasText: 'Fairbairn' })).toHaveCount(1);
    await boat.click();
    await expect(page.getByTestId('member-row').filter({ hasText: 'Fairbairn' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Collapse all units' }).click();
    await expect(page.getByTestId('member-row')).toHaveCount(0);
    await page.getByRole('button', { name: 'Expand all units' }).click();
    await expect(page.getByTestId('member-row').filter({ hasText: 'Fairbairn' })).toHaveCount(1);
});

test('the group button says what it will do next', async ({ page }) => {
    await mockCommand(page);
    await page.goto('/command/members');
    await page.getByRole('button', { name: 'Group by unit' }).click();
    await expect(page.getByRole('button', { name: 'Group by unit' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Ungroup' }).click();
    await expect(page.getByRole('button', { name: 'Group by unit' })).toBeVisible();
});

test('an account update on the hub reloads the members', async ({ page }) => {
    const { calls, hubs, state } = await mockCommand(page);
    await page.goto('/command/members');
    await expect(page.getByTestId('member-row')).toHaveCount(15);
    const before = memberCalls(calls).length;
    await expect.poll(() => hubs.connected('all')).toBe(true);
    state.census[0].lastname = 'Aaronson';
    hubs.send('all', 'ReceiveAccountUpdate');
    await expect(page.getByTestId('member-row').first()).toContainText('Aaronson');
    expect(memberCalls(calls).length).toBeGreaterThan(before);
});

test('on a phone a member opens in a sheet', async ({ page }) => {
    await mockCommand(page);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/command/members');
    await page.getByTestId('member-row').filter({ hasText: 'Holloway' }).click();
    const sheet = page.getByRole('dialog', { name: 'Member' });
    await expect(sheet).toContainText('NCOiC SFM');
    await sheet.getByRole('button', { name: 'Back' }).click();
    await expect(sheet).toHaveCount(0);
});

test('a failed members load shows the failed state', async ({ page }) => {
    const { state } = await mockCommand(page);
    state.failing.push('GET /command/members');
    await page.goto('/command/members');
    await expect(page.getByRole('alert')).toContainText('Members did not load');
});
