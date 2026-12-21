import { expect, test, type Page } from '@playwright/test';
import { mockApi } from './mock-api';
import { mockProfile } from './profile/profile-mock';

async function pixels(page: Page, selector: string) {
    return page.locator(selector).evaluate((canvas: HTMLCanvasElement) => {
        const data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
        let hash = 2166136261;
        for (const byte of data) hash = Math.imul(hash ^ byte, 16777619);
        return hash;
    });
}

for (const item of [
    { name: 'about', path: '/information/about', selector: 'canvas[data-sand="about"]' },
    { name: 'login', path: '/login', selector: 'canvas[data-sand="login"]' },
    { name: 'profile', path: '/profile', selector: 'canvas[data-sand="profile"]' },
]) {
    test(`${item.name} sand reacts to the pointer and respects reduced motion`, async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.addInitScript(() => { Math.random = () => 0; });
        if (item.name === 'profile') await mockProfile(page);
        else await mockApi(page, { role: item.name === 'login' ? 'guest' : 'member' });
        for (const motion of ['no-preference', 'reduce'] as const) {
            await page.emulateMedia({ reducedMotion: motion });
            await page.goto(item.path);
            const canvas = page.locator(item.selector);
            await expect(canvas).toHaveAttribute('data-ready', '1');
            const painted = await canvas.evaluate((element: HTMLCanvasElement) => {
                const data = element.getContext('2d')!.getImageData(0, 0, element.width, element.height).data;
                let opaque = 0;
                for (let i = 3; i < data.length; i += 4) if (data[i]! >= 60) opaque += 1;
                return opaque;
            });
            expect(painted, `${item.name} sand painted no opaque pixels`).toBeGreaterThan(100);
            const before = await pixels(page, item.selector);
            await canvas.evaluate((element: HTMLCanvasElement) => {
                const box = element.getBoundingClientRect();
                element.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 }));
            });
            await page.waitForTimeout(500);
            const after = await pixels(page, item.selector);
            if (motion === 'reduce') expect(after).toEqual(before);
            else expect(after).not.toEqual(before);
        }
    });
}
