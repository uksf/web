import { expect, test } from '@playwright/test';
import { mockApi, type MockOptions } from '../mock-api';
import { homeNow } from './home-fixtures';

test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(homeNow); });

const image = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';
const cases: [string, MockOptions][] = [
    ['guest', { role: 'guest' }],
    ['guest with gallery', { role: 'guest', instagram: ['i1', 'i2', 'i3', 'i4', 'i5'].map(id => ({ id, media_url: image })) }],
    ['member', { role: 'member' }],
    ['admin', { role: 'admin' }]
];

for (const [name, options] of cases) {
    for (const [width, height] of [[1366, 768], [1440, 900], [1920, 1080]]) {
        test(`${name} Home at ${width}x${height} fits the screen without scrolling`, async ({ page }) => {
            await page.setViewportSize({ width, height });
            await mockApi(page, options);
            await page.goto('/home');
            await expect(page.locator('.app-home .hero')).toBeVisible();
            if (options.instagram) await expect(page.getByTestId('gallery').locator('img')).toHaveCount(5);
            const layout = await page.evaluate(() => ({ scroll: document.scrollingElement!.scrollHeight, bottom: document.querySelector('.app-home > .hero, .app-home-main')!.getBoundingClientRect().bottom }));
            expect(layout.scroll).toBe(height);
            expect(layout.bottom).toBe(height - 36);
        });
    }
}
