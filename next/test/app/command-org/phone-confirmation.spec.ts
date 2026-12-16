import { expect, test } from '@playwright/test';
import { mockCommand } from './command-mock';

test('phone role deletion confirmation is above its editor and can be cancelled', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await mockCommand(page);
    await page.goto('/command/roles');
    await page.getByRole('button', { name: /Zeus/ }).click();
    await page.getByRole('button', { name: 'Delete role' }).click();
    const dialog = page.getByRole('dialog', { name: 'Delete Zeus?' });
    const cancel = dialog.getByRole('button', { name: 'Cancel' });
    await expect(cancel).toBeVisible();
    expect(await cancel.evaluate(element => {
        const rect = element.getBoundingClientRect();
        return element.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
    })).toBe(true);
    await cancel.click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('dialog', { name: 'Role', exact: true })).toBeVisible();
});
