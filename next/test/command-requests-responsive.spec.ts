import { expect, test } from '@playwright/test';

test('requests route follows the viewport at desktop, tablet and phone widths', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1400 });
    await page.goto('/__boards/command-requests/Cmd-01-Requests');
    await expect(page.locator('.vh.command-requests')).toBeVisible();
    await expect.poll(() => page.locator('.hw').evaluate(element => getComputedStyle(element).gridTemplateColumns.split(' ').length)).toBe(2);
    await page.setViewportSize({ width: 768, height: 2280 });
    await expect(page.locator('.vh.command-requests')).toBeVisible();
    await expect(page.locator('.hw')).toHaveCSS('grid-template-columns', '596px');
    await page.setViewportSize({ width: 1264, height: 705 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await page.setViewportSize({ width: 375, height: 812 });
    await expect(page.locator('.vp.command-requests')).toBeVisible();
    await expect(page.locator('.vp .pq')).toBeVisible();
    await expect(page.locator('.vp .p1tabs a.on')).toHaveCSS('scroll-margin-inline-start', '56px');
    await expect(page.locator('.vp .p1tabs a.on')).toHaveCSS('scroll-margin-inline-end', '56px');
    await expect(page).toHaveURL(/\/command-requests\/Cmd-01-Requests$/);
});
