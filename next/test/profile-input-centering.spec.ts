import { expect, test } from '@playwright/test';
import { renderPage } from './render';

test('password fields keep their text line centred in the input box', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/profile/change-password', 1440, 1000, false);
    for (const label of ['Current password', 'New password', 'Confirm new password']) {
        const input = page.getByLabel(label, { exact: true });
        const centres = await input.evaluate(element => {
            const inputBox = element.getBoundingClientRect();
            const fieldBox = element.parentElement!.getBoundingClientRect();
            return [inputBox.top + inputBox.height / 2, fieldBox.top + fieldBox.height / 2];
        });
        expect(centres[0]).toBeCloseTo(centres[1], 1);
        await expect(input).toHaveCSS('line-height', '21px');
        await expect(input).toHaveCSS('height', '21px');
    }
    await context.close();
});
