import { expect, test } from '@playwright/test';
import { renderPage } from './render';

test('rejecting a request requires confirmation and cancellation preserves it', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/command-requests/Cmd-01-Requests', 1440, 1000, false);
    const cards = page.locator('.rqc');
    const count = await cards.count();
    await cards.first().getByRole('button', { name: 'Reject' }).click();
    const dialog = page.getByRole('dialog', { name: 'Reject request?' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(cards).toHaveCount(count);
    await cards.first().getByRole('button', { name: 'Reject' }).click();
    await dialog.getByRole('button', { name: 'Reject' }).click();
    await expect(cards).toHaveCount(count - 1);
    await context.close();
});
