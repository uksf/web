import { expect, test } from '@playwright/test';
import { renderPage } from './render';

test('reset failure dialog closes and returns focus to the form', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/public/reset/failed', 1440, 900, false);
    const dialog = page.getByRole('dialog', { name: 'That reset link is not valid' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveCSS('width', '460px');
    const size = await dialog.boundingBox();
    expect(size?.height).toBe(209.6875);
    await expect(dialog).toHaveCSS('font-family', 'Roboto, "Helvetica Neue", Arial, sans-serif');
    await expect(dialog.getByRole('heading')).toHaveCSS('line-height', '20px');
    await expect(dialog.getByRole('button', { name: 'Send a new link' })).toBeVisible();
    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByLabel('Email Address')).toBeVisible();
    await context.close();
});
