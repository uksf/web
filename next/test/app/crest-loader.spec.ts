import { expect, test, type Page } from '@playwright/test';

type CrestWindow = Window & { crest?: { unmount: () => void }; frameCalls?: { count: number } };

async function opaque(page: Page) {
    return page.locator('canvas[data-crest]').evaluate((canvas: HTMLCanvasElement) => {
        const data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
        let count = 0;
        for (let i = 3; i < data.length; i += 4) if (data[i]! >= 40) count += 1;
        return count;
    });
}

test('reduced motion shows a settled crest', async ({ page }) => {
    test.setTimeout(60_000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/login');
    await page.evaluate(async () => {
        const harness = await import('/test/app/crest-harness.tsx' as string);
        (window as CrestWindow).crest = harness.mountCrest();
    });
    await expect(page.locator('canvas[data-crest]')).toHaveAttribute('data-ready', '1');
    expect(await opaque(page)).toBeGreaterThan(200);
    const before = await opaque(page);
    const hash = await page.locator('canvas[data-crest]').evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
    await page.waitForTimeout(1000);
    expect(await page.locator('canvas[data-crest]').evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL())).toBe(hash);
    expect(before).toBeGreaterThan(200);
});

test('unmount stops crest frames', async ({ page }) => {
    test.setTimeout(60_000);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.addInitScript(() => {
        const calls = { count: 0 };
        (window as CrestWindow).frameCalls = calls;
        const request = window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame = callback => { calls.count += 1; return request(callback); };
    });
    await page.goto('/login');
    await page.evaluate(async () => {
        const harness = await import('/test/app/crest-harness.tsx' as string);
        (window as CrestWindow).crest = harness.mountCrest();
    });
    await expect(page.locator('canvas[data-crest]')).toHaveAttribute('data-ready', '1');
    expect(await opaque(page)).toBeGreaterThan(50);
    const running = await page.evaluate(() => (window as CrestWindow).frameCalls!.count);
    expect(running).toBeGreaterThan(1);
    await page.evaluate(() => (window as CrestWindow).crest!.unmount());
    const stopped = await page.evaluate(() => (window as CrestWindow).frameCalls!.count);
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => (window as CrestWindow).frameCalls!.count)).toBe(stopped);
});
