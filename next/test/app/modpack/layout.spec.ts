import { expect, test } from '@playwright/test';
import { mockModpack } from './mock-modpack';

test('the desktop guide opens troubleshooting without scrolling the page', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockModpack(page, 'member');
    await page.goto('/modpack/guide');
    await expect(page.locator('#guide-help')).toHaveCount(0);
    const scrolled = await page.evaluate(() => document.documentElement.scrollHeight > document.documentElement.clientHeight + 1);
    expect(scrolled, 'guide page scrolls at 1440x900').toBe(false);
    await page.getByRole('button', { name: 'Troubleshooting' }).click();
    await expect(page.locator('#guide-help')).toBeVisible();
    await expect(page.locator('#guide-help')).toContainText("Can't join server");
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
