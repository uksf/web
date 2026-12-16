import { expect, test } from '@playwright/test';
import { mockCommand } from './command-mock';

test('ranks load from the API with member counts, and an admin edits a rank inline', async ({ page }) => {
    const { writes } = await mockCommand(page);
    await page.goto('/command/ranks');
    const rows = page.getByTestId('rank-row');
    await expect(rows).toHaveCount(30);
    await expect(rows.nth(0)).toContainText('Brigadier');
    await expect(rows.filter({ hasText: 'Corporal' }).first()).toContainText('6');
    await page.getByRole('button', { name: 'Edit Corporal', exact: true }).click();
    const form = page.getByRole('form', { name: 'Edit Corporal' });
    await form.getByLabel('Abbreviation').fill('Cpl2');
    await form.getByRole('button', { name: 'Save' }).click();
    await expect(form).toHaveCount(0);
    await expect(rows.filter({ hasText: 'Cpl2' })).toHaveCount(1);
    expect(writes()).toEqual([{ method: 'PATCH', path: '/ranks', body: { id: 'rank-20', name: 'Corporal', abbreviation: 'Cpl2', teamspeakGroup: '16', discordRoleId: '412058932403240971', order: 20 } }]);
});

test('adding a rank posts the form, and a taken TeamSpeak ID blocks the insert', async ({ page }) => {
    const { writes, state } = await mockCommand(page);
    await page.goto('/command/ranks');
    await page.getByRole('button', { name: 'Add rank' }).click();
    const form = page.getByRole('form', { name: 'New rank' });
    await form.getByLabel('Name').fill('Staff Sergeant');
    await form.getByLabel('Abbreviation').fill('SSgt');
    await form.getByLabel('TeamSpeak group').fill('15');
    await expect(form.getByRole('alert')).toHaveText(/Sergeant uses ID 15/);
    await expect(form.getByRole('button', { name: 'Add' })).toBeDisabled();
    await form.getByLabel('TeamSpeak group').fill('155');
    await expect(form.getByRole('alert')).toHaveCount(0);
    await form.getByRole('button', { name: 'Add' }).click();
    await expect(page.getByTestId('rank-row').filter({ hasText: 'Staff Sergeant' })).toHaveCount(1);
    expect(writes()).toEqual([{ method: 'POST', path: '/ranks', body: { name: 'Staff Sergeant', abbreviation: 'SSgt', teamspeakGroup: '155', discordRoleId: '' } }]);
    expect(state.ranks.at(-1)?.name).toBe('Staff Sergeant');
});

test('inserting a rank after Sergeant posts it and then the new order', async ({ page }) => {
    const { writes, state } = await mockCommand(page);
    await page.goto('/command/ranks');
    await page.getByRole('button', { name: 'Insert a rank after Sergeant', exact: true }).click();
    const form = page.getByRole('form', { name: 'New rank' });
    await form.getByLabel('Name').fill('Staff Sergeant');
    await form.getByLabel('Abbreviation').fill('SSgt');
    await form.getByRole('button', { name: 'Add' }).click();
    await expect(form).toHaveCount(0);
    const names = await page.getByTestId('rank-row').locator('.nm').allTextContents();
    expect(names.slice(18, 21)).toEqual(['Sergeant', 'Staff Sergeant', 'Flight Sergeant']);
    expect(writes().map(call => `${call.method} ${call.path}`)).toEqual(['POST /ranks', 'POST /ranks/order']);
    expect(state.ranks[19].name).toBe('Staff Sergeant');
});

test('deleting a rank confirms with its members and calls DELETE', async ({ page }) => {
    const { writes } = await mockCommand(page);
    await page.goto('/command/ranks');
    await page.getByRole('button', { name: 'Delete Corporal', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Delete Corporal?' });
    await expect(dialog).toContainText('6 members have this rank');
    await expect(dialog.locator('.who span')).toHaveCount(6);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await page.getByRole('button', { name: 'Delete Captain', exact: true }).click();
    await expect(page.getByRole('dialog')).toContainText('No members have this rank');
    await page.getByRole('button', { name: 'Delete rank' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByTestId('rank-row').filter({ hasText: 'Captain' })).toHaveCount(1);
    expect(writes()).toEqual([{ method: 'DELETE', path: '/ranks/rank-8', body: undefined }]);
});

test('a rank moves with the keyboard handle and the order is posted', async ({ page }) => {
    const { writes } = await mockCommand(page);
    await page.goto('/command/ranks');
    await page.getByRole('button', { name: 'Move Brigadier' }).focus();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByTestId('rank-row').nth(0)).toContainText('Air Commodore');
    const order = writes()[0];
    expect(order.path).toBe('/ranks/order');
    expect((order.body as { name: string }[]).slice(0, 2).map(rank => rank.name)).toEqual(['Air Commodore', 'Brigadier']);
});

test('a refused rank reorder preserves the authoritative order for the next move', async ({ page }) => {
    const { state, writes } = await mockCommand(page);
    state.failing.push('POST /ranks/order');
    await page.goto('/command/ranks');
    await page.getByRole('button', { name: 'Move Brigadier' }).focus();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByText('The API refused the change')).toBeVisible();
    await expect(page.getByTestId('rank-row').nth(0)).toContainText('Brigadier');
    state.failing.length = 0;
    await page.getByRole('button', { name: 'Move Air Commodore' }).focus();
    await page.keyboard.press('ArrowDown');
    await expect.poll(() => writes().filter(call => call.path === '/ranks/order').length).toBe(2);
    const order = writes().filter(call => call.path === '/ranks/order')[1].body as { name: string }[];
    expect(order.slice(0, 2).map(rank => rank.name)).toEqual(['Brigadier', 'Colonel']);
});

test('a failed rank load shows the failed state, and a refused change shows the API error', async ({ page }) => {
    const { state } = await mockCommand(page);
    state.failing.push('GET /ranks');
    await page.goto('/command/ranks');
    await expect(page.getByRole('alert')).toContainText('Ranks did not load');
    state.failing.length = 0;
    state.failing.push('DELETE /ranks/rank-8');
    await page.getByRole('button', { name: 'Try again' }).click();
    await page.getByRole('button', { name: 'Delete Captain', exact: true }).click();
    await page.getByRole('button', { name: 'Delete rank' }).click();
    await expect(page.getByText('The API refused the change')).toBeVisible();
});

test('a command member who is not an admin sees ranks read only', async ({ page }) => {
    await mockCommand(page, { claims: { 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role': ['COMMAND'] } });
    await page.goto('/command/ranks');
    await expect(page.getByTestId('ranks')).toContainText('Brigadier');
    await expect(page.getByRole('button', { name: 'Add rank' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Edit / })).toHaveCount(0);
});
