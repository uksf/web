import { expect, test } from '@playwright/test';
import { renderPage } from './render';

test('command unit select keeps its field label and styling', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/command/phone/units/air-troop', 375, 1000, false);
    const select = page.getByRole('combobox', { name: 'Branch' });
    await expect(select).toHaveText('Combat');
    await expect(select).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await select.click();
    await page.getByRole('option', { name: 'Auxiliary' }).click();
    await expect(select).toHaveText('Auxiliary');
    await context.close();
});

test('select supports keyboard navigation, type-ahead and cancellation', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/_gallery', 1280, 900, false);
    try {
        const select = page.getByRole('combobox', { name: 'Country' });
        await expect(select).toHaveText('United Kingdom');
        await expect(page.getByRole('listbox')).toHaveCount(0);
        await select.focus();
        await select.press('ArrowDown');
        await expect(select).toHaveAttribute('aria-expanded', 'true');
        await expect(page.getByRole('option', { name: 'France' })).toHaveClass('active');
        await select.press('End');
        await select.press('Enter');
        await expect(select).toHaveText('Germany');
        await select.press('Home');
        await select.press('Escape');
        await expect(select).toHaveText('Germany');
        await select.press('f');
        await select.press('Enter');
        await expect(select).toHaveText('France');
        await expect(page.getByRole('listbox')).toHaveCount(0);
        await select.click();
        await page.getByRole('option', { name: 'Germany' }).click();
        await expect(select).toHaveText('Germany');
        await select.click();
        await page.locator('h2').first().click();
        await expect(select).toHaveAttribute('aria-expanded', 'false');
        await select.click();
        await page.getByRole('listbox').evaluate(element => element.dispatchEvent(new Event('scroll')));
        await expect(select).toHaveAttribute('aria-expanded', 'true');
        await page.evaluate(() => window.scrollBy(0, 40));
        await expect(select).toHaveAttribute('aria-expanded', 'false');
    } finally {
        await context.close();
    }
});
