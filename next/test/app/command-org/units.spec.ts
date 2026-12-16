import { expect, test, type Page } from '@playwright/test';
import { mockCommand } from './command-mock';

const row = (page: Page, name: string) => page.getByTestId('unit-row').filter({ has: page.getByRole('button', { name, exact: true }) });

test('the unit tree loads and selecting a unit loads it into the editor, then saves with PUT', async ({ page }) => {
    const { writes, calls } = await mockCommand(page);
    await page.goto('/command/units');
    await expect(page.getByTestId('unit-row')).toHaveCount(16);
    await page.getByRole('button', { name: 'Air Troop', exact: true }).click();
    const form = page.getByRole('form', { name: 'Edit Air Troop' });
    await expect(form).toContainText('UKSF › Sabre Squadron › Strike Element');
    await expect(form.getByLabel('Callsign')).toHaveValue('Kestrel');
    await expect(form.getByRole('button', { name: 'Save' })).toBeDisabled();
    await form.getByLabel('Unit icon').fill('air-troop.png');
    await form.getByRole('button', { name: 'Save' }).click();
    await expect(form).toHaveCount(0);
    expect(calls.some(call => call.method === 'GET' && call.path === '/units/u-air')).toBe(true);
    expect(writes()).toEqual([{ method: 'PUT', path: '/units/u-air', body: { id: 'u-air', name: 'Air Troop', shortname: 'Air Troop', branch: 0, parent: 'u-strike', callsign: 'Kestrel', icon: 'air-troop.png', teamspeakGroup: '139', discordRoleId: '387258057182281728', preferShortname: false, order: 0, members: ['a', 'b'] } }]);
    await expect(page).toHaveURL(/\/command\/units$/);
});

test('adding a unit posts the form and a taken name blocks it', async ({ page }) => {
    const { writes } = await mockCommand(page);
    await page.goto('/command/units');
    await page.getByRole('button', { name: 'Add unit' }).click();
    const form = page.getByRole('form', { name: 'New unit' });
    await form.getByLabel('Unit name').fill('Boat Troop');
    await expect(form.getByRole('alert')).toHaveText('That name is already in use');
    await form.getByLabel('Unit name').fill('Signals Troop');
    await form.getByLabel('Short name', { exact: true }).fill('Signals');
    await form.getByLabel('Unit icon').fill('signals.png');
    await expect(form.getByRole('alert')).toHaveCount(0);
    await form.getByRole('combobox', { name: 'Parent unit' }).click();
    await page.getByRole('option', { name: 'Support Element' }).click();
    await form.getByRole('button', { name: 'Add unit' }).click();
    await expect(form).toHaveCount(0);
    expect(writes()).toEqual([{ method: 'POST', path: '/units', body: { name: 'Signals Troop', shortname: 'Signals', parent: 'u-support', branch: 0, teamspeakGroup: '', discordRoleId: '', callsign: '', icon: 'signals.png', preferShortname: false } }]);
});

test('deleting a unit lists who moves to Reserves and which medic attachments end', async ({ page }) => {
    const { writes } = await mockCommand(page);
    await page.goto('/command/units?unit=u-air');
    await page.getByRole('button', { name: 'Delete unit' }).click();
    const dialog = page.getByRole('dialog', { name: 'Delete Air Troop' });
    await expect(dialog).toContainText('2 members move to Reserves');
    await expect(dialog).toContainText('1 medic attachment ends');
    await expect(dialog).toContainText('LCpl.Pryce.T');
    await dialog.getByRole('button', { name: 'Delete unit' }).click();
    await expect(dialog).toHaveCount(0);
    expect(writes()).toEqual([{ method: 'DELETE', path: '/units/u-air', body: undefined }]);
});

test('dragging a unit onto another parent reparents it after the drop target', async ({ page }) => {
    const { writes } = await mockCommand(page);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto('/command/units');
    await page.getByRole('button', { name: 'Move Mortars' }).dragTo(row(page, 'Boat Troop'));
    await expect.poll(() => writes()).toEqual([{ method: 'PATCH', path: '/units/u-mortars/parent', body: { index: 2, parentId: 'u-strike' } }]);
});

test('dragging within the same parent reorders, and the arrow keys move a unit', async ({ page }) => {
    const { writes } = await mockCommand(page);
    await page.goto('/command/units');
    await page.getByRole('button', { name: 'Move Air Troop' }).dragTo(row(page, 'Mobility Troop'));
    await expect.poll(() => writes().length).toBe(1);
    await page.getByRole('button', { name: 'Move Snipers' }).focus();
    await page.keyboard.press('ArrowUp');
    await expect.poll(() => writes()).toEqual([
        { method: 'PATCH', path: '/units/u-air/order', body: { index: 2 } },
        { method: 'PATCH', path: '/units/u-snipers/order', body: { index: 2 } }
    ]);
});

test('the branch tabs switch trees, parents collapse, and non-admins get no drag handles', async ({ page }) => {
    await mockCommand(page, { claims: { 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role': ['COMMAND'] } });
    await page.goto('/command/units');
    await expect(page.getByRole('button', { name: /^Move / })).toHaveCount(0);
    await page.getByRole('button', { name: 'Collapse Sabre Squadron' }).click();
    await expect(page.getByTestId('unit-row')).toHaveCount(5);
    await page.getByRole('tab', { name: 'Auxiliary' }).click();
    await expect(page).toHaveURL(/branch=auxiliary/);
    await expect(page.getByTestId('unit-row')).toHaveCount(3);
    await expect(page.getByTestId('unit-row').first()).toContainText('Command Staff');
});

test('a failed tree load shows the failed state', async ({ page }) => {
    const { state } = await mockCommand(page);
    state.failing.push('GET /units/tree');
    await page.goto('/command/units');
    await expect(page.getByRole('alert')).toContainText('Units did not load');
});

test('unit parents exclude descendants and branches cannot be deleted', async ({ page }) => {
    await mockCommand(page);
    await page.goto('/command/units?unit=u-sabre');
    const form = page.getByRole('form', { name: 'Edit Sabre Squadron' });
    await form.getByRole('combobox', { name: 'Parent unit' }).click();
    await expect(page.getByRole('option', { name: 'Strike Element' })).toHaveCount(0);
    await expect(page.getByRole('option', { name: 'Air Troop' })).toHaveCount(0);
    await expect(page.getByRole('option', { name: 'UKSF' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(form.getByRole('button', { name: 'Delete unit' })).toBeDisabled();
    await expect(form.getByText('Move child units before deleting this unit')).toBeVisible();
});

test('branch roots cannot be moved or deleted', async ({ page }) => {
    await mockCommand(page);
    await page.goto('/command/units?unit=u-uksf');
    const form = page.getByRole('form', { name: 'Edit UKSF' });
    await expect(form).toBeVisible();
    await expect(form.getByRole('combobox', { name: 'Branch' })).toHaveCount(0);
    await expect(form.getByRole('combobox', { name: 'Parent unit' })).toHaveCount(0);
    await expect(form.getByRole('button', { name: 'Delete unit' })).toBeDisabled();
    await expect(form.getByText('Branch roots cannot be deleted')).toBeVisible();
});

test('a failed unit list offers retry before opening an editor', async ({ page }) => {
    const { state } = await mockCommand(page);
    state.failing.push('GET /units');
    await page.goto('/command/units?unit=new');
    await expect(page.getByRole('alert')).toContainText('Unit list did not load');
    state.failing.length = 0;
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('form', { name: 'New unit' })).toBeVisible();
});

test('an empty unit list shows a stable recovery state', async ({ page }) => {
    const { state } = await mockCommand(page);
    state.units = [];
    await page.goto('/command/units?unit=new');
    await expect(page.getByRole('alert')).toContainText('No units are available');
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
});

test('on a phone a unit opens in a sheet', async ({ page }) => {
    await mockCommand(page);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/command/units');
    await page.getByRole('button', { name: 'Air Troop', exact: true }).click();
    const sheet = page.getByRole('dialog', { name: 'Unit' });
    await expect(sheet.getByLabel('Unit name')).toHaveValue('Air Troop');
    await sheet.getByRole('button', { name: 'Back' }).click();
    await expect(sheet).toHaveCount(0);
});
