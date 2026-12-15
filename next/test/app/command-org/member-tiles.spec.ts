import { expect, test } from '@playwright/test';
import { initialState, mockCommand } from './command-mock';

for (const width of [1100, 1440]) {
    test(`the rank, role and unit actions sit on the bottom of each card at ${width}px`, async ({ page }) => {
        const state = initialState();
        const first = state.census[0];
        state.census[0] = { ...first, unitObject: { ...first.unitObject!, name: 'Joint Special Forces Aviation Wing Reserve Detachment Training Flight' } };
        await mockCommand(page, { state });
        await page.setViewportSize({ width, height: 900 });
        await page.goto('/command/members');
        const tiles = page.getByTestId('member-detail').locator('.mBt');
        await expect(tiles).toHaveCount(3);
        await expect(tiles.nth(2)).toContainText('Training Flight');
        const gaps = await tiles.evaluateAll(cards => cards.map(card => Math.round(card.getBoundingClientRect().bottom - card.querySelector('.a')!.getBoundingClientRect().bottom)));
        expect(gaps).toEqual([14, 14, 14]);
    });
}
