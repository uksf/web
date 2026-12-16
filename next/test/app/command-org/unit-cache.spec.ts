import { expect, test } from '@playwright/test';
import { mockCommand } from './command-mock';

test('reopening an edited unit reloads its saved detail instead of cached values', async ({ page }) => {
    const { state, writes } = await mockCommand(page);
    await page.goto('/command/units?unit=u-air');
    const form = page.getByRole('form', { name: 'Edit Air Troop' });
    await form.getByLabel('Short name', { exact: true }).fill('Air Updated');
    await form.getByRole('button', { name: 'Save' }).click();
    await expect.poll(() => writes().some(write => write.method === 'PUT' && write.path === '/units/u-air')).toBe(true);
    state.unit.shortname = 'Air Updated';
    await expect(form).toHaveCount(0);
    await page.getByRole('button', { name: 'Air Troop', exact: true }).first().click();
    await expect(page.getByRole('form', { name: 'Edit Air Troop' }).getByLabel('Short name', { exact: true })).toHaveValue('Air Updated');
});
