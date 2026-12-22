import { expect, test, type Locator } from '@playwright/test';
import { mockApi, type MockOptions } from '../mock-api';
import { homeNow } from './home-fixtures';

test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(homeNow); });

const image = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';
const cases: [string, MockOptions][] = [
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
            const layout = await page.evaluate(() => ({ scroll: document.scrollingElement!.scrollHeight, bottom: document.querySelector('.app-home > .hero')!.getBoundingClientRect().bottom }));
            expect(layout.scroll).toBe(height);
            expect(layout.bottom).toBe(height - 36);
        });
    }
}

test('signed-out Home matches the hero to the sidebar and runs the gallery under both', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockApi(page, { role: 'guest', instagram: ['i1', 'i2', 'i3', 'i4', 'i5'].map(id => ({ id, media_url: image })) });
    await page.goto('/home');
    await expect(page.getByTestId('gallery').locator('img')).toHaveCount(5);
    const box = async (locator: Locator) => { const found = await locator.boundingBox(); if (!found) throw new Error(`${locator} has no box`); return found; };
    const hero = await box(page.getByTestId('hero')), side = await box(page.getByTestId('sidebar')), gallery = await box(page.getByTestId('gallery'));
    expect(hero.height).toBeGreaterThanOrEqual(420);
    expect(hero.height).toBeCloseTo(side.height, 0);
    expect(gallery.x).toBeCloseTo(hero.x, 0);
    expect(gallery.x + gallery.width).toBeCloseTo(side.x + side.width, 0);
    expect(gallery.height).toBeCloseTo(358, 0);
});

test('signed-out home with no gallery fills the hero and the sand fills that hero', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockApi(page, { role: 'guest', instagram: [] });
    await page.goto('/home');
    await expect(page.getByTestId('hero')).toBeVisible();
    await expect(page.getByTestId('gallery')).toHaveCount(0);
    await expect(page.locator('.app-hero-sand')).toHaveCount(1);
    const layout = await page.evaluate(() => {
        const hero = document.querySelector('.hero.guest')!;
        const sand = document.querySelector('.app-hero-sand')!;
        const heroBox = hero.getBoundingClientRect();
        const sandBox = sand.getBoundingClientRect();
        const side = document.querySelector('[data-testid="sidebar"]')!.getBoundingClientRect();
        return { hero: heroBox.height, client: hero.clientHeight, sand: sandBox.height, side: side.height, sandTop: sandBox.top, heroTop: heroBox.top, view: window.innerHeight };
    });
    expect(layout.hero, `hero ${layout.hero} sidebar ${layout.side}`).toBeGreaterThanOrEqual(layout.side - 1);
    expect(Math.abs(layout.sand - layout.client), `sand ${layout.sand} hero client ${layout.client}`).toBeLessThan(2);
    expect(Math.abs(layout.sandTop - layout.heroTop), `sand top ${layout.sandTop} hero top ${layout.heroTop}`).toBeLessThan(2);
});
