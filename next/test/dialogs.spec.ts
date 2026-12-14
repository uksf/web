import { expect, test } from '@playwright/test';
import { renderPage } from './render';

test('confirm dialog runs confirm and cancel and restores focus', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/dialogs/harness', 800, 700, false);
    const opener = page.getByRole('button', { name: 'Open confirm' });
    await opener.focus();
    await opener.click();
    const dialog = page.getByRole('dialog', { name: 'Delete the LOA?' });
    await expect(dialog).toBeFocused();
    await page.getByRole('button', { name: 'Delete LOA' }).click();
    await expect(page.getByTestId('status')).toHaveText('confirmed');
    await expect(dialog).toHaveCount(0);
    await expect(opener).toBeFocused();
    await opener.click();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByTestId('status')).toHaveText('cancelled');
    await expect(opener).toBeFocused();
    await opener.click();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('status')).toHaveText('cancelled');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(opener).toBeFocused();
    await context.close();
});

test('reset failure dialog actions use the shared button height', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/public/reset/failed', 1440, 900, false);
    const dialog = page.getByRole('dialog', { name: 'That reset link is not valid' });
    await expect(dialog.getByRole('button', { name: 'Close' })).toHaveCSS('height', '36px');
    await expect(dialog.getByRole('button', { name: 'Send a new link' })).toHaveCSS('height', '36px');
    await context.close();
});

test('message dialog closes from the button and Escape', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/dialogs/harness', 800, 700, false);
    const opener = page.getByRole('button', { name: 'Open message' });
    await opener.focus();
    await opener.click();
    const dialog = page.getByRole('dialog', { name: 'Could not save' });
    await expect(dialog).toBeFocused();
    await page.getByRole('button', { name: 'Close' }).click();
    await expect(page.getByTestId('status')).toHaveText('closed');
    await expect(opener).toBeFocused();
    await opener.click();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('status')).toHaveText('closed');
    await expect(opener).toBeFocused();
    await context.close();
});

test('connect prompt runs connect and later', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/dialogs/harness', 800, 700, false);
    const opener = page.getByRole('button', { name: 'Open connect' });
    await opener.focus();
    await opener.click();
    await expect(page.getByRole('dialog', { name: 'Connect TeamSpeak' })).toBeFocused();
    await page.getByRole('button', { name: 'Connect TeamSpeak' }).click();
    await expect(page.getByTestId('status')).toHaveText('connected');
    await expect(opener).toBeFocused();
    await opener.click();
    await page.getByRole('button', { name: 'Later' }).click();
    await expect(page.getByTestId('status')).toHaveText('later');
    await opener.click();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('status')).toHaveText('later');
    await expect(opener).toBeFocused();
    await context.close();
});

test('validation report dismisses and the update banner shows the version text', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/dialogs/harness', 800, 700, false);
    await expect(page.getByText('New version')).toHaveCount(2);
    await page.locator('.bn .ib3').click();
    await expect(page.getByTestId('status')).toHaveText('dismissed');
    await expect(page.locator('.bn')).toHaveCount(0);
    await context.close();
});
