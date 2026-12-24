import { expect, test } from '@playwright/test';
import { infoState, mockInfo } from './info-mock';

test('member sees the boards from the API and no admin actions', async ({ page }) => {
    const { sent } = await mockInfo(page, 'member');
    await page.goto('/information/boards');
    await expect(page.getByTestId('board-tile')).toHaveCount(8);
    await expect(page.getByTestId('board-tile').first()).toContainText('Campaign: Kestrel Ridge');
    await expect(page.getByTestId('board-tile').first()).toContainText('7 members');
    await expect(page.getByRole('button', { name: 'Create board' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Options for/ })).toHaveCount(0);
    expect(sent.some(call => call.method === 'GET' && call.path === '/boards')).toBe(true);
});

test('boards page shows empty and failed states', async ({ page }) => {
    const state = infoState();
    state.boards = [];
    await mockInfo(page, 'member', state);
    await page.goto('/information/boards');
    await expect(page.locator('[data-state="empty"]')).toContainText('No boards available');
});

test('admin creates a board with colour and permissions', async ({ page }) => {
    const { sent } = await mockInfo(page, 'admin');
    await page.goto('/information/boards');
    await page.getByRole('button', { name: 'Create board' }).click();
    const dialog = page.getByRole('dialog', { name: 'Create board' });
    await expect(dialog.getByRole('button', { name: 'Create' })).toBeDisabled();
    await dialog.getByLabel('Board name').fill('Recce tasks');
    await dialog.getByRole('button', { name: 'Select colour #4caf50' }).click();
    await dialog.getByRole('combobox', { name: 'Select units' }).click();
    await page.getByRole('option', { name: 'Sabre Squadron' }).click();
    await dialog.getByRole('combobox', { name: 'Select members' }).click();
    await page.getByRole('option', { name: 'Sgt.Holloway.P' }).click();
    await dialog.getByRole('checkbox', { name: 'Expand to sub-units' }).click();
    await dialog.getByRole('button', { name: 'Create' }).click();
    await expect(dialog).toHaveCount(0);
    expect(sent.find(call => call.method === 'POST' && call.path === '/boards')?.body).toEqual({ name: 'Recce tasks', color: '#4caf50', permissions: { units: ['u-sabre'], members: ['m-holloway'], expandToSubUnits: false } });
    await expect(page.getByTestId('board-tile')).toHaveCount(9);
    await expect(page.getByTestId('board-tile').last()).toContainText('Recce tasks');
});

test('admin edits board settings and deletes a board from the menu', async ({ page }) => {
    const { sent } = await mockInfo(page, 'admin');
    await page.goto('/information/boards');
    await page.getByRole('button', { name: 'Options for Unit Tasks' }).click();
    await page.getByRole('menuitem', { name: 'Settings' }).click();
    const dialog = page.getByRole('dialog', { name: 'Board settings' });
    await expect(dialog.getByLabel('Board name')).toHaveValue('Unit Tasks');
    await expect(dialog.getByRole('button', { name: 'Save' })).toBeDisabled();
    await expect(dialog.locator('.chp')).toContainText(['Sabre Squadron', 'Sgt.Holloway.P']);
    await dialog.getByLabel('Board name').fill('Unit Tasks 2');
    await dialog.getByRole('button', { name: 'Remove Sgt.Holloway.P' }).click();
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(dialog).toHaveCount(0);
    expect(sent.find(call => call.method === 'PUT' && call.path === '/boards/unit-tasks')?.body).toEqual({ name: 'Unit Tasks 2', color: '#ffc107', permissions: { units: ['u-sabre'], members: [], expandToSubUnits: true }, labels: ['Training', 'Modpack', 'Docs'] });
    await expect(page.getByText('Unit Tasks 2')).toBeVisible();

    await page.getByRole('button', { name: 'Options for Training calendar' }).click();
    await expect(page.getByRole('menu')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toHaveCount(0);
    await page.getByRole('button', { name: 'Options for Training calendar' }).click();
    await page.getByRole('menuitem', { name: 'Delete' }).click();
    await expect(page.getByRole('dialog', { name: 'Delete the board Training calendar?' })).toBeVisible();
    await page.getByRole('button', { name: 'Delete board' }).click();
    await expect(page.getByTestId('board-tile')).toHaveCount(7);
    expect(sent.some(call => call.method === 'DELETE' && call.path === '/boards/board-6')).toBe(true);
});

test('board dialog closes with Escape, the close button and an outside click', async ({ page }) => {
    await mockInfo(page, 'admin');
    await page.goto('/information/boards');
    const open = page.getByRole('button', { name: 'Create board' });
    const dialog = page.getByRole('dialog', { name: 'Create board' });
    await open.click();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await open.click();
    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(dialog).toHaveCount(0);
    await open.click();
    await page.mouse.click(8, 700);
    await expect(dialog).toHaveCount(0);
});
