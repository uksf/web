import { expect, test } from '@playwright/test';

test('moving a unit places it after the drop target', async ({ page }) => {
    await page.goto('/__boards/command/units');
    const source = page.getByRole('button', { name: 'drag_indicator Mortars' });
    const target = page.getByRole('button', { name: 'drag_indicator Air Troop' });
    await source.dragTo(target);
    await expect(page.locator('.u7t > button').nth(4)).toContainText('Mortars');
});
