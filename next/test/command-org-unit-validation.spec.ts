import { expect, test } from '@playwright/test';

test('duplicate unit names block creation until both names are available', async ({ page }) => {
    await page.goto('/__boards/command/units/add');
    await page.getByLabel('Unit name').fill('Air Troop');
    await page.getByLabel('Short name', { exact: true }).fill('Boat Troop');
    await expect(page.getByText('That name is already in use')).toHaveCount(2);
    await expect(page.getByRole('button', { name: 'Add unit' })).toBeDisabled();
    await page.getByLabel('Unit name').fill('New Troop');
    await page.getByLabel('Short name', { exact: true }).fill('New');
    await expect(page.getByText('That name is already in use')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Add unit' })).toBeEnabled();
});
