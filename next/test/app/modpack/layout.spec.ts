import { expect, test } from '@playwright/test';
import { mockModpack } from './mock-modpack';

test('the desktop guide scrolls to troubleshooting', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockModpack(page, 'member');
    await page.goto('/modpack/guide');
    await expect(page.locator('#guide-help')).toBeAttached();
    await page.mouse.move(1100, 700);
    for (let i = 0; i < 20; i++) await page.mouse.wheel(0, 700);
    await expect(page.locator('#guide-help')).toBeInViewport();
});

test('desktop release rows retain the board height and padding', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockModpack(page, 'member');
    await page.goto('/modpack/releases');
    const rows = page.getByRole('navigation', { name: 'Releases' }).getByRole('link');
    await expect(rows).toHaveCount(13);
    for (const row of await rows.all()) {
        await expect(row).toHaveCSS('height', '42px');
        await expect(row).toHaveCSS('padding-left', '12px');
        await expect(row).toHaveCSS('padding-right', '12px');
    }
});
