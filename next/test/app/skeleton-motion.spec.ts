import { expect, test, type Page } from '@playwright/test';
import { apiUrl, mockApi } from './mock-api';
import { sweepHandlers } from './sweep-fixtures';

const shellPaths = /^\/(auth|accounts$|notifications|hub|version)/;

async function openLoading(page: Page, path: string, reducedMotion: 'reduce' | 'no-preference') {
    await page.emulateMedia({ reducedMotion });
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockApi(page, { role: 'admin', extra: sweepHandlers() });
    await page.route(url => url.href.startsWith(apiUrl), async route => {
        if (shellPaths.test(new URL(route.request().url()).pathname)) await route.fallback();
    });
    await page.goto(path);
    await page.locator('.sk [data-bars]').first().waitFor({ state: 'attached' });
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

const sweepAt = (page: Page, time: number) => page.evaluate(at => {
    const sweeps = document.getAnimations().filter(item => (item as CSSAnimation).animationName === 'sk-sweep');
    sweeps.forEach(item => { item.pause(); item.currentTime = at; });
    return sweeps.length;
}, time);

for (const path of ['/personnel/roster', '/units/orbat', '/command/requests', '/recruitment']) {
    test(`${path} loading bars are rounded and the light moves across them`, async ({ page }) => {
        await openLoading(page, path, 'no-preference');
        const bar = page.locator('.sk [data-bars]').first();
        expect(await sweepAt(page, 0)).toBeGreaterThan(0);
        const dark = await bar.screenshot({ animations: 'allow' });
        const frames: boolean[] = [];
        for (const time of [300, 600, 900, 1200, 1500]) {
            await sweepAt(page, time);
            frames.push(!(await bar.screenshot({ animations: 'allow' })).equals(dark));
        }
        expect(frames).toContain(true);
        const square = await page.locator('.sk [data-bars]').evaluateAll(items => items.filter(item => item.getClientRects().length && !/ A /i.test(getComputedStyle(item).clipPath)).map(item => `${item.tagName}.${item.className}: ${getComputedStyle(item).clipPath}`));
        expect(square).toEqual([]);
    });
}

test('loading bars stay still for someone who asked for reduced motion', async ({ page }) => {
    await openLoading(page, '/personnel/roster', 'reduce');
    expect(await sweepAt(page, 0)).toBe(0);
});
