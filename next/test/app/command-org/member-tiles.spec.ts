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
        const spacing = await page.locator('.mBg').evaluate(grid => {
            const style = getComputedStyle(grid);
            const cards = [...grid.querySelectorAll('.mBt')];
            const gap = cards.length > 1 ? Math.round(cards[1].getBoundingClientRect().top - cards[0].getBoundingClientRect().bottom) : 0;
            const beside = cards.length > 1 ? Math.round(cards[1].getBoundingClientRect().left - cards[0].getBoundingClientRect().right) : 0;
            return { column: style.columnGap, row: style.rowGap, gap, beside };
        });
        expect(spacing.column, `column gap ${spacing.column}, beside ${spacing.beside}`).toBe('10px');
        expect(spacing.row, `row gap ${spacing.row}, stacked ${spacing.gap}`).toBe('10px');
    });
}
