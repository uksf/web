import { expect, test } from '@playwright/test';
import { renderPage } from './render';

test('request select supports keyboard navigation, type-ahead and selection', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/command-requests/Cmd-03-1-Request-dialog', 1440, 900, false);
    const select = page.getByRole('combobox', { name: 'New rank' });
    await select.focus();
    await page.keyboard.press('ArrowDown');
    await expect(select).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await expect(select).toHaveText('Sergeantarrow_drop_down');
    await expect(select).toHaveAttribute('aria-expanded', 'false');
    await page.keyboard.press('Home');
    await page.keyboard.press('Escape');
    await expect(select).toHaveText('Sergeantarrow_drop_down');
    await page.keyboard.press('l');
    await page.keyboard.press('Enter');
    await expect(select).toHaveText('Lance Corporalarrow_drop_down');
    await context.close();
});
