import { test, expect } from '@playwright/test';

test('PBO selection responds to click and Space', async ({ page }) => {
    await page.goto('/__boards/modpack/workshop/intervention');
    const checkbox = page.getByRole('checkbox', { name: 'cba_main.pbo' });
    await expect(checkbox).toHaveAttribute('aria-checked', 'false');
    await checkbox.click();
    await expect(checkbox).toHaveAttribute('aria-checked', 'true');
    await checkbox.focus();
    await page.keyboard.press('Space');
    await expect(checkbox).toHaveAttribute('aria-checked', 'false');
});
