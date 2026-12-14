import { test, expect } from '@playwright/test';

test('workshop removal requires confirmation and error uses a message dialog', async ({ page }) => {
    await page.goto('/__boards/modpack/workshop/attention');
    await page.getByRole('button', { name: 'View error' }).click();
    await expect(page.getByRole('dialog', { name: 'Download failed' })).toContainText('Steam timed out');
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await page.getByRole('button', { name: 'Uninstall Jet Pack Mod' }).click();
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(page.getByText('Jet Pack Mod')).toBeVisible();
    await page.getByRole('button', { name: 'Uninstall Jet Pack Mod' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Uninstall' }).click();
    await expect(page.getByText('Jet Pack Mod')).toHaveCount(0);
});

test('phone workshop removal can be cancelled and confirmed', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/__boards/modpack/workshop');
    await page.getByRole('button', { name: 'Actions for Jet Pack Mod' }).click();
    await page.getByRole('button', { name: 'Uninstall', exact: true }).click();
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(page.getByText('Jet Pack Mod')).toBeVisible();
    await page.getByRole('button', { name: 'Actions for Jet Pack Mod' }).click();
    await page.getByRole('button', { name: 'Uninstall', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Uninstall' }).click();
    await expect(page.getByText('Jet Pack Mod')).toHaveCount(0);
});
