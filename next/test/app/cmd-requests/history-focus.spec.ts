import { expect, test } from '@playwright/test';
import { openRequests } from './handlers';

test('keyboard focus visibly highlights the history filter', async ({ page }) => {
    await openRequests(page, {}, {}, '/command/requests/history');
    const input = page.getByLabel('Filter by member or type');
    const wrapper = input.locator('..');
    const idle = await wrapper.evaluate(element => getComputedStyle(element).boxShadow);
    await input.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await expect(input).toBeFocused();
    const focused = await wrapper.evaluate(element => getComputedStyle(element).boxShadow);
    expect(focused, 'history filter focus shadow must differ from its unfocused shadow').not.toBe(idle);
});
