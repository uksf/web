import { expect, test } from '@playwright/test';
import { mockApi } from './mock-api';

const sections = ['home', 'units', 'operations', 'personnel', 'recruitment', 'command', 'admin', 'modpack', 'information'];

for (const width of [1440, 640]) {
    test(`the side bar draws one icon per section and the header names the member at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await mockApi(page, { role: 'admin' });
        await page.goto('/home');
        const icons = page.getByTestId('side-nav').locator('svg');
        await expect(icons).toHaveCount(sections.length);
        expect(await icons.evaluateAll(all => all.map(icon => icon.getAttribute('data-icon')))).toEqual(sections);
        for (const box of await icons.evaluateAll(all => all.map(icon => { const { width: w, height: h } = icon.getBoundingClientRect(); return [w, h]; }))) expect(box).toEqual([24, 24]);
        const profile = page.getByRole('button', { name: 'Profile menu' });
        await expect(profile.locator('b')).toHaveText('SqnLdr.Hartley.J');
        expect(await profile.locator('b').evaluate(label => label.scrollWidth <= label.clientWidth)).toBe(true);
        const header = (await page.getByTestId('header').boundingBox())!;
        const button = (await profile.boundingBox())!;
        expect(button.x + button.width).toBeLessThanOrEqual(header.x + header.width);
        if (process.env.ICON_SHOTS) await page.screenshot({ path: `${process.env.ICON_SHOTS}/w${width}.png` });
        await profile.click();
        await expect(page.getByRole('menuitem', { name: /Sign out/ })).toBeVisible();
    });
}

test('phones show initials in the header and the new icons in the tab bar and More menu', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mockApi(page, { role: 'member' });
    await page.goto('/home');
    await expect(page.getByRole('button', { name: 'Profile menu, SqnLdr.Hartley.J' })).toHaveText('JH');
    await expect(page.getByTestId('tab-bar').locator('svg')).toHaveCount(5);
    await page.getByRole('button', { name: 'More' }).click();
    const more = page.getByRole('navigation', { name: 'More sections' });
    expect(await more.locator('svg').evaluateAll(all => all.map(icon => icon.getAttribute('data-icon')))).toEqual(['units', 'information']);
    if (process.env.ICON_SHOTS) await page.screenshot({ path: `${process.env.ICON_SHOTS}/phone.png` });
});
