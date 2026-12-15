import { expect, test } from '@playwright/test';
import { mockCommand } from './command-mock';

test('roles load with member counts and an admin adds a role', async ({ page }) => {
    const { writes, state } = await mockCommand(page);
    await page.goto('/command/roles');
    await expect(page.getByTestId('role-row')).toHaveCount(31);
    await page.getByRole('button', { name: 'Add role' }).click();
    const form = page.getByRole('form', { name: 'New role' });
    await form.getByLabel('Role name').fill('Rifleman');
    await expect(form.getByRole('alert')).toHaveText(/already in use/);
    await expect(form.getByRole('button', { name: 'Add' })).toBeDisabled();
    await form.getByLabel('Role name').fill('Signaller');
    await expect(form.getByRole('alert')).toHaveCount(0);
    await form.getByRole('button', { name: 'Add' }).click();
    await expect(page.getByTestId('role-row').filter({ hasText: 'Signaller' })).toHaveCount(1);
    expect(writes()).toEqual([{ method: 'PUT', path: '/roles', body: { name: 'Signaller' } }]);
    expect(state.roles.some(role => role.name === 'Signaller')).toBe(true);
});

test('an admin renames a role inline and Escape cancels an edit', async ({ page }) => {
    const { writes } = await mockCommand(page);
    await page.goto('/command/roles');
    await page.getByRole('button', { name: 'Edit Gunner', exact: true }).click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('form')).toHaveCount(0);
    await page.getByRole('button', { name: 'Edit Gunner', exact: true }).click();
    const form = page.getByRole('form', { name: 'Edit Gunner' });
    await form.getByLabel('Role name').fill('Machine Gunner');
    await form.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByTestId('role-row').filter({ hasText: 'Machine Gunner' })).toHaveCount(1);
    expect(writes()).toEqual([{ method: 'PATCH', path: '/roles', body: { id: 'role-7', name: 'Machine Gunner', order: 7, roleType: 0 } }]);
});

test('deleting a role lists its members and calls DELETE', async ({ page }) => {
    const { writes } = await mockCommand(page);
    await page.goto('/command/roles');
    await page.getByRole('button', { name: 'Delete Zeus', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Delete Zeus?' });
    await expect(dialog).toContainText('No members have this role');
    await dialog.getByRole('button', { name: 'Delete role' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByTestId('role-row').filter({ hasText: 'Zeus' })).toHaveCount(0);
    expect(writes()).toEqual([{ method: 'DELETE', path: '/roles/role-30', body: undefined }]);
});

test('a command member who is not an admin sees roles read only', async ({ page }) => {
    await mockCommand(page, { claims: { 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role': ['COMMAND'] } });
    await page.goto('/command/roles');
    await expect(page.getByTestId('role-row').first()).toContainText('2iC JSFAW');
    await expect(page.getByRole('button', { name: 'Add role' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Delete / })).toHaveCount(0);
});

test('on a phone a role opens in a sheet that saves', async ({ page }) => {
    const { writes } = await mockCommand(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/command/roles');
    await page.getByRole('button', { name: /^Sniper/ }).click();
    const sheet = page.getByRole('dialog', { name: 'Role' });
    await sheet.getByLabel('Role name').fill('Sharpshooter');
    await sheet.getByRole('button', { name: 'Save' }).click();
    await expect(sheet).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Sharpshooter/ })).toBeVisible();
    expect(writes().map(call => `${call.method} ${call.path}`)).toEqual(['PATCH /roles']);
});

test('roles use the ranks and training layout: an Add role button above an A to Z table', async ({ page }) => {
    await mockCommand(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/command/roles');
    await expect(page.getByTestId('role-row')).toHaveCount(31);
    await expect(page.getByRole('button', { name: 'New role name' })).toHaveCount(0);
    await expect(page.getByRole('textbox')).toHaveCount(0);
    const names = await page.getByTestId('role-row').locator('.nm').allTextContents();
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
    const button = await page.locator('[data-testid="roles"] > .bar').getByRole('button', { name: 'Add role' }).boundingBox();
    const table = await page.locator('[data-testid="roles"] .kt').boundingBox();
    if (!button || !table) throw new Error('the Add role button or the roles table has no box');
    expect(button.y + button.height).toBeLessThan(table.y);
    expect(Math.round(table.width)).toBe(1000);
    await page.getByRole('button', { name: 'Add role' }).click();
    await expect(page.getByRole('form', { name: 'New role' }).getByLabel('Role name')).toBeFocused();
});
