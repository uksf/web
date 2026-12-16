import { expect, test } from '@playwright/test';
import { mockCommand } from './command-mock';

test('Escape closes the unit parent picker without discarding the phone editor draft', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await mockCommand(page);
    await page.goto('/command/units?unit=u-air');
    const form = page.getByRole('dialog', { name: 'Unit' });
    await form.getByLabel('Unit name', { exact: true }).fill('Air Troop draft');
    const picker = form.getByRole('combobox', { name: 'Parent unit' });
    await picker.click();
    await expect(picker).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(picker).toHaveAttribute('aria-expanded', 'false');
    await expect(form.getByLabel('Unit name', { exact: true })).toHaveValue('Air Troop draft');
    await page.keyboard.press('Escape');
    await expect(form).toHaveCount(0);
});
