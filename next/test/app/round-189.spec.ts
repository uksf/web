import { expect, test } from '@playwright/test';
import { adminApi, route } from './admin/admin-mocks';
import { auditRows, paged } from './admin/log-fixtures';
import { mockModpack } from './modpack/mock-modpack';

test('desktop title and tabs share one row, and a list row uses the shared inset tint', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await adminApi(page, recorder => [route(recorder, 'get', '/logging/audit', paged(auditRows, 1482))]);
    await page.goto('/admin/audit');
    const header = page.locator('.phr');
    await expect(header).toBeVisible();
    const place = await header.evaluate(row => {
        const title = row.querySelector('h1');
        const nav = row.querySelector('nav');
        if (!(title instanceof HTMLElement) || !(nav instanceof HTMLElement)) throw new Error('title row is missing the title or the tabs');
        const titleBox = title.getBoundingClientRect();
        const navBox = nav.getBoundingClientRect();
        return {
            size: getComputedStyle(title).fontSize,
            sameRow: Math.abs(titleBox.bottom - navBox.bottom) < 8,
            tabsAfterTitle: navBox.left > titleBox.right - 4
        };
    });
    expect(place.size, `title size ${place.size}`).toBe('24px');
    expect(place.sameRow, 'title and tabs are not on one row').toBe(true);
    expect(place.tabsAfterTitle, 'tabs do not follow the title').toBe(true);
    const row = page.locator('.list-rows button.lr').first();
    await expect(row).toBeVisible();
    const shape = await row.evaluate(element => {
        const style = getComputedStyle(element);
        return { radius: style.borderTopLeftRadius, left: style.borderLeftWidth, cursor: style.cursor };
    });
    expect(shape, `audit row ${JSON.stringify(shape)}`).toEqual({ radius: '6px', left: '0px', cursor: 'pointer' });
});

test('phone keeps the title above the tabs', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await adminApi(page, recorder => [route(recorder, 'get', '/logging/audit', paged(auditRows, 1482))]);
    await page.goto('/admin/audit');
    await expect(page.getByRole('heading', { name: 'Admin' })).toBeVisible();
    await expect(page.locator('.phr')).toHaveCount(0);
});

test('a modpack release row uses the shared list style', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockModpack(page, 'admin');
    await page.goto('/modpack/releases');
    const row = page.locator('.list-rows > a').first();
    await expect(row).toBeVisible();
    const radius = await row.evaluate(element => getComputedStyle(element).borderTopLeftRadius);
    expect(radius, `release row radius ${radius}`).toBe('6px');
});

test('a focused control uses the brass ring', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockModpack(page, 'member');
    await page.goto('/modpack/guide');
    const button = page.getByRole('button', { name: 'Troubleshooting' });
    await button.focus();
    const outline = await button.evaluate(element => getComputedStyle(element).outlineColor);
    expect(outline, `focus ring ${outline}`).toBe('rgb(224, 194, 122)');
});
