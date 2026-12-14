import { expect, test } from '@playwright/test';

test('member qualification switches respond to pointer and Space', async ({ page }) => {
    await page.goto('/__boards/command-requests/Cmd-24-Request-from-member');
    await page.locator('.ovl').first().waitFor();
    await page.locator('.ovl, .dlg3').evaluateAll(elements => elements.forEach(element => element.remove()));
    const medic = page.getByRole('switch', { name: 'Medic', exact: true });
    await expect(medic).toHaveAttribute('aria-checked', 'true');
    await medic.click();
    await expect(medic).toHaveAttribute('aria-checked', 'false');
    await medic.press('Space');
    await expect(medic).toHaveAttribute('aria-checked', 'true');
});
