import { expect, test } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl, mockApi } from './mock-api';

const notification = { id: 'n1', owner: 'x', icon: 'group', message: 'Rank changed', link: '', timestamp: '2026-10-01T10:00:00Z', read: false };

for (const width of [1440, 640]) for (const unread of [true, false]) {
    test(`the notifications button lights on hover at ${width}px with ${unread ? 'an unread notification' : 'nothing unread'}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await mockApi(page, { role: 'member', extra: [http.get(`${apiUrl}/notifications`, () => HttpResponse.json([{ ...notification, read: !unread }]))] });
        await page.goto('/home');
        const bell = page.getByRole('button', { name: unread ? 'Notifications, 1 new' : 'Notifications', exact: true });
        await expect(bell).toHaveText(unread ? 'notifications1' : 'notifications');
        await expect(bell).toHaveCSS('background-image', 'none');
        await bell.hover();
        await expect(bell).toHaveCSS('background-image', 'linear-gradient(rgba(255, 240, 210, 0.1), rgba(255, 240, 210, 0.1))');
        await expect(bell).toHaveCSS('border-radius', '10px');
        if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/bell-${width}-${unread}.png`, clip: { x: width - 320, y: 0, width: 320, height: 60 } });
    });
}

for (const width of [1440, 640]) {
    test(`the profile button lights once as a whole on hover at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await mockApi(page, { role: 'member' });
        await page.goto('/home');
        const profile = page.getByRole('button', { name: /^Profile menu/ });
        await expect(profile).toHaveCSS('background-color', 'rgba(255, 240, 210, 0.08)');
        await expect(profile).toHaveCSS('background-image', 'none');
        await profile.hover();
        await expect(profile).toHaveCSS('background-image', 'linear-gradient(rgba(255, 240, 210, 0.1), rgba(255, 240, 210, 0.1))');
        for (const part of ['b', '.qmi']) {
            await expect(profile.locator(part)).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
            await expect(profile.locator(part)).toHaveCSS('background-image', 'none');
        }
        if (process.env.ICON_SHOTS) await page.screenshot({ path: `${process.env.ICON_SHOTS}/hover-${width}.png`, clip: { x: width - 640, y: 0, width: 640, height: 64 } });
    });
}
