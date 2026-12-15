import { expect, test } from '@playwright/test';
import { openRequests } from './handlers';

for (const width of [1100, 1440, 1920]) {
    test(`the history panel hugs the right edge and fills the page height at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await openRequests(page);
        const side = page.getByRole('region', { name: 'History' });
        await expect(side.getByRole('link', { name: 'All history' })).toBeVisible();
        const tabs = await page.locator('.app-cmdreq .p1tabs').boundingBox();
        const panel = await side.locator('.pn').boundingBox();
        const link = await side.getByRole('link', { name: 'All history' }).boundingBox();
        const list = await page.getByRole('region', { name: 'Waiting on you' }).boundingBox();
        if (!tabs || !panel || !link || !list) throw new Error('history panel, tabs or list has no box');
        expect(Math.round(panel.x + panel.width)).toBe(Math.round(tabs.x + tabs.width));
        expect(Math.round(panel.x - (list.x + list.width))).toBe(18);
        expect(900 - (link.y + link.height)).toBeGreaterThanOrEqual(0);
        expect(900 - (link.y + link.height)).toBeLessThan(48);
    });
}

test('the history page opens with every row collapsed', async ({ page }) => {
    await openRequests(page, {}, {}, '/command/requests/history');
    await expect(page.getByText('1 – 50 of 1,624')).toBeVisible();
    await expect(page.locator('.hsx[aria-expanded="true"]')).toHaveCount(0);
    await expect(page.getByText('Approval overridden by Maj.Ashworth.R')).toBeVisible();
    await expect(page.getByText(/^Asked by /)).toHaveCount(0);
});
