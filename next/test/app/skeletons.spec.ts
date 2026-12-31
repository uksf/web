import { expect, test } from '@playwright/test';
import { homeNow } from './home/home-fixtures';
import { apiUrl, mockApi } from './mock-api';
import { sweepHandlers } from './sweep-fixtures';
import { sweepRoutes } from './sweep-routes';

const shellPaths = /^\/(auth|accounts$|notifications|hub|version)/;
const pages = sweepRoutes().filter(route => route.path === route.expectPath && route.role === 'admin');

test('the skeleton sweep covers the signed-in pages', () => {
    expect(pages.length).toBeGreaterThan(50);
});

for (const { pattern, path, text } of pages) {
    test(`${pattern} keeps its page while its data loads`, async ({ page }) => {
        const errors: string[] = [];
        page.on('pageerror', error => errors.push(error.message));
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.clock.setFixedTime(homeNow);
        await mockApi(page, { role: 'admin', extra: sweepHandlers() });
        let release = () => undefined as void;
        const released = new Promise<void>(resolve => { release = resolve; });
        await page.route(url => url.href.startsWith(apiUrl), async route => {
            if (!shellPaths.test(new URL(route.request().url()).pathname)) await released;
            await route.fallback();
        });
        await page.goto(path);
        const main = page.locator('#main');
        await expect(main).toBeVisible();
        await expect.poll(() => main.evaluate(element => element.textContent?.trim().length ?? 0)).toBeGreaterThan(0);
        for (const width of [1440, 375]) {
            await page.setViewportSize({ width, height: 900 });
            await expect(page.locator('canvas[data-loader=crest]')).toHaveCount(0);
            await expect.poll(() => main.evaluate(element => element.scrollWidth - element.clientWidth), `sideways scroll at ${width}px`).toBeLessThanOrEqual(0);
            expect(await page.locator('.sk').evaluateAll(items => items.filter(item => !item.hasAttribute('inert') || item.getAttribute('aria-hidden') !== 'true').length)).toBe(0);
        }
        await page.setViewportSize({ width: 1440, height: 900 });
        release();
        await expect(page.getByText(text).or(page.getByTitle(text)).first()).toBeAttached();
        await expect(page.locator('.sk')).toHaveCount(0);
        expect(errors).toEqual([]);
    });
}
