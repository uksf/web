import { expect, test } from '@playwright/test';
import { horizontalOverflow } from '../control-audit';
import { openRequests } from './handlers';

const widths = [320, 375, 640, 768, 1024, 1280, 1440, 1920];

for (const width of widths) {
    test(`requests, history and the new request dialog fit at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await openRequests(page);
        await expect(page.getByRole('button', { name: 'New request' })).toBeVisible();
        expect(await horizontalOverflow(page)).toBe(0);
        await page.getByRole('button', { name: 'New request' }).click();
        await expect(page.getByRole('dialog', { name: 'New request' })).toBeVisible();
        expect(await horizontalOverflow(page)).toBe(0);
        await page.goto('/command/requests/history');
        await expect(page.getByRole('navigation', { name: 'History pages' })).toBeVisible();
        expect(await horizontalOverflow(page)).toBe(0);
    });
}
