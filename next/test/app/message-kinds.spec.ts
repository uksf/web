import { expect, test, type Locator } from '@playwright/test';
import { adminHandlers } from './admin/admin-handlers';
import { adminApi, apiError, route } from './admin/admin-mocks';

const icon = (dialog: Locator) => dialog.locator('.qic');

test('a finished tool shows a gold message', async ({ page }) => {
    await adminApi(page, recorder => [route(recorder, 'get', '/discord/roles', 'Admin: 1001'), ...adminHandlers(recorder)]);
    await page.goto('/admin/tools');
    await page.getByRole('button', { name: 'Run Get Discord Roles' }).click();
    const dialog = page.getByRole('dialog', { name: 'Discord roles' });
    await expect(icon(dialog)).toHaveClass('qic gold');
    await expect(icon(dialog)).toHaveText('check_circle');
    await expect(dialog.getByRole('button')).toHaveText(['Close']);
});

test('a failed tool shows a red message with the server reason, and Try again runs it once more', async ({ page }) => {
    let fail = true;
    const { recorder } = await adminApi(page, recorder => [route(recorder, 'get', '/discord/roles', () => fail ? apiError('The bot is offline', 500) : 'Admin: 1001'), ...adminHandlers(recorder)]);
    await page.goto('/admin/tools');
    await page.getByRole('button', { name: 'Run Get Discord Roles' }).click();
    const failed = page.getByRole('dialog', { name: 'Discord roles did not load' });
    await expect(icon(failed)).toHaveClass('qic red');
    await expect(failed).toContainText('The server said: The bot is offline');
    await expect(failed.getByRole('button')).toHaveText(['Close', 'Try again']);
    fail = false;
    await failed.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('dialog', { name: 'Discord roles' })).toContainText('Admin: 1001');
    await expect(failed).toHaveCount(0);
    expect(recorder.find('GET', '/discord/roles')).toHaveLength(2);
});

test('a page you cannot open shows an amber message', async ({ page }) => {
    await adminApi(page, recorder => [route(recorder, 'get', '/variables', () => apiError('Forbidden', 403)), ...adminHandlers(recorder)]);
    await page.goto('/admin/variables');
    const dialog = page.getByRole('dialog', { name: 'You do not have the permissions needed to view this page' });
    await expect(icon(dialog)).toHaveClass('qic amber');
    await expect(icon(dialog)).toHaveText('block');
});
