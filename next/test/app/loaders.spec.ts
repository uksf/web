import { expect, test, type Page } from '@playwright/test';
import type { LoaderName } from './loader-harness';

type LoaderWindow = Window & { loader?: { unmount: () => void }; loaderDraws?: number };

const names: LoaderName[] = ['crest', 'contours'];
const canvas = (page: Page, name: LoaderName) => page.locator(`canvas[data-loader=${name}]`);

async function mount(page: Page, name: LoaderName, motion: 'reduce' | 'no-preference') {
    await page.emulateMedia({ reducedMotion: motion });
    await page.goto('/login');
    await page.evaluate(async loader => {
        const harness = await import('/test/app/loader-harness.tsx' as string);
        (window as LoaderWindow).loader = harness.mountLoader(loader);
    }, name);
    await expect(canvas(page, name)).toHaveAttribute('data-ready', '1');
}

const image = (page: Page, name: LoaderName) => canvas(page, name).evaluate((element: HTMLCanvasElement) => element.toDataURL());

const drawn = (page: Page, name: LoaderName) => canvas(page, name).evaluate((element: HTMLCanvasElement) => {
    const { width, height } = element;
    const data = element.getContext('2d')!.getImageData(0, 0, width, height).data;
    let left = width, right = 0, top = height, bottom = 0;
    for (let i = 3; i < data.length; i += 4) {
        if (data[i]! < 60) continue;
        const x = (i >> 2) % width;
        const y = Math.floor((i >> 2) / width);
        left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
    return { width: (right - left) / width * element.clientWidth, height: (bottom - top) / height * element.clientHeight };
});

for (const name of names) {
    test(`${name} stays still under reduced motion and redraws at a new size`, async ({ page }) => {
        await mount(page, name, 'reduce');
        const before = await image(page, name);
        await page.waitForTimeout(500);
        expect(await image(page, name)).toBe(before);
        const wide = await drawn(page, name);
        expect(wide.height).toBeGreaterThan(180);
        await page.evaluate(() => { document.getElementById('loader-host')!.style.width = '160px'; });
        await expect.poll(() => canvas(page, name).evaluate((element: HTMLCanvasElement) => element.width / Math.min(2, devicePixelRatio))).toBe(160);
        const narrow = await drawn(page, name);
        expect(narrow.width).toBeGreaterThan(40);
        expect(narrow.width).toBeLessThan(wide.width);
    });

    test(`${name} moves, and stops drawing once it is gone`, async ({ page }) => {
        await page.addInitScript(() => {
            const clear = CanvasRenderingContext2D.prototype.clearRect;
            CanvasRenderingContext2D.prototype.clearRect = function (...area) {
                if (this.canvas instanceof HTMLCanvasElement && this.canvas.dataset.loader) (window as LoaderWindow).loaderDraws = ((window as LoaderWindow).loaderDraws ?? 0) + 1;
                clear.apply(this, area);
            };
        });
        await mount(page, name, 'no-preference');
        const before = await image(page, name);
        await expect.poll(() => image(page, name)).not.toBe(before);
        await page.evaluate(() => (window as LoaderWindow).loader!.unmount());
        const stopped = await page.evaluate(() => (window as LoaderWindow).loaderDraws!);
        expect(stopped).toBeGreaterThan(1);
        await page.waitForTimeout(400);
        expect(await page.evaluate(() => (window as LoaderWindow).loaderDraws!)).toBe(stopped);
    });
}

test('the crest holds, becomes a round orb, then forms the crest again', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-11-04T12:00:00Z') });
    await mount(page, 'crest', 'no-preference');
    const shape = async () => { const { width, height } = await drawn(page, 'crest'); return height / width; };
    await page.clock.pauseAt(new Date('2026-11-04T13:00:00Z'));
    const readings: number[] = [];
    for (let i = 0; i < 34; i++) { readings.push(await shape()); await page.clock.runFor(250); }
    const crestLike = readings.map(value => value > 1.5);
    const orbLike = readings.map(value => value > 0.94 && value < 1.06);
    expect(crestLike.filter(Boolean).length, readings.map(value => value.toFixed(2)).join(' ')).toBeGreaterThanOrEqual(8);
    expect(orbLike.filter(Boolean).length, readings.map(value => value.toFixed(2)).join(' ')).toBeGreaterThanOrEqual(8);
});

test('the contours reach across the whole panel', async ({ page }) => {
    await mount(page, 'contours', 'reduce');
    const { width, height } = await drawn(page, 'contours');
    expect(width).toBeGreaterThan(480);
    expect(height).toBeGreaterThan(270);
});
