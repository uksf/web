import { expect, test } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { horizontalOverflow } from './control-audit';
import { accounts, apiUrl, mockApi } from './mock-api';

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
    expect(await page.getByTestId('tab-bar').locator('svg').evaluateAll(all => all.map(icon => icon.getAttribute('data-icon')))).toEqual(['home', 'operations', 'personnel', 'modpack', 'more']);
    await page.getByRole('button', { name: 'More' }).click();
    const more = page.getByRole('navigation', { name: 'More sections' });
    expect(await more.locator('svg').evaluateAll(all => all.map(icon => icon.getAttribute('data-icon')))).toEqual(['units', 'information']);
    if (process.env.ICON_SHOTS) await page.screenshot({ path: `${process.env.ICON_SHOTS}/phone.png` });
});

const withAccount = (fields: object) => http.get(`${apiUrl}/accounts`, () => HttpResponse.json({ ...accounts.member, ...fields }));

for (const [displayName, firstname, lastname, shown] of [[' ', 'James', 'Hartley', 'James Hartley'], [undefined, undefined, undefined, 'Account']]) {
    test(`a member with no display name is shown as ${shown}`, async ({ page }) => {
        await mockApi(page, { role: 'member', extra: [withAccount({ displayName, firstname, lastname })] });
        await page.goto('/home');
        await expect(page.getByRole('button', { name: `Profile menu, ${shown}` }).locator('b')).toHaveText(shown!);
    });
}

const long = 'SqnLdr.Montgomerywellington.J';

test('a long name is shown in full where there is room', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockApi(page, { role: 'member', extra: [withAccount({ displayName: long })] });
    await page.goto('/home');
    const label = page.getByRole('button', { name: `Profile menu, ${long}` }).locator('b');
    await expect(label).toHaveText(long);
    expect(await label.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
});

for (const width of [320, 390, 640, 1440]) {
    test(`viewing as a member with a long name fits the header at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 844 });
        await mockApi(page, { role: 'member', claims: { impersonator: 'admin-1' }, extra: [withAccount({ displayName: long })] });
        await page.goto('/home');
        const profile = page.getByRole('button', { name: 'Profile menu' });
        await expect(profile).toBeVisible();
        const boxes = await page.getByTestId('header').locator(':scope > *').evaluateAll(all => all.map(node => node.getBoundingClientRect()).filter(box => box.width > 0).map(box => [Math.floor(box.left), Math.floor(box.right)]));
        for (const [index, box] of boxes.entries()) expect(box[1]).toBeLessThanOrEqual(boxes[index + 1]?.[0] ?? width);
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
        await profile.click();
        await expect(page.getByRole('menu').locator('b')).toHaveText(long);
    });
}
