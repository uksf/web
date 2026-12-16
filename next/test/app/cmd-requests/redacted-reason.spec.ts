import { expect, test } from '@playwright/test';
import { myRequests } from './fixtures';
import { openRequests } from './handlers';

for (const phone of [false, true]) {
    test(`redacted active reason is labelled as hidden on ${phone ? 'phone' : 'desktop'}`, async ({ page }) => {
        if (phone) await page.setViewportSize({ width: 375, height: 812 });
        const request = { ...myRequests[0], reasonHidden: true, displayReason: null };
        await openRequests(page, { mine: [request], other: [] });
        if (phone) await page.getByRole('button', { name: /Pte.Ellingham.O/ }).click();
        const view = phone ? page.getByRole('dialog', { name: 'Promotion for Pte.Ellingham.O' }) : page.getByRole('article', { name: 'Promotion for Pte.Ellingham.O' });
        await expect(view.getByText('Reason hidden')).toBeVisible();
    });
}
