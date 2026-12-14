import { expect, test } from '@playwright/test';
import { renderPage } from './render';

test('application chat reveals the earlier fixture messages', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/apply/accepted', 1440, 1260, false);
    try {
        const chat = page.locator('.rvm');
        await expect(chat.locator('.m')).toHaveCount(4);
        await chat.getByRole('link', { name: 'Show 4 earlier messages' }).click();
        await expect(chat.locator('.m')).toHaveCount(8);
        await expect(chat).toContainText('Hello, I have applied to join UKSF.');
        await expect(chat).toContainText('We use TeamSpeak and the in-game radio.');
        await expect(chat.getByRole('link', { name: 'Show 4 earlier messages' })).toHaveCount(0);
    } finally {
        await context.close();
    }
});
