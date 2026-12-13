import { expect, test } from '@playwright/test';
import { renderPage } from './render';

test('Home renders in the pinned setup', async ({ browser }) => {
    const app = await renderPage(browser, '/', 1440, 1388, false);
    await expect(app.page.locator('[data-testid="home"]')).toBeVisible();
    await expect(app.page.locator('.btn.sm').first()).toHaveCSS('height', '36px');
    await app.context.close();
});
