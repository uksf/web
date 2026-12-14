import { expect, test } from '@playwright/test';
import { renderPage } from './render';

test('history filters requests and toggles the expanded request', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/command-requests/Cmd-23-Requests-history', 1440, 900, false);
    await expect(page.getByText('Leads a fireteam well on main ops')).toBeVisible();
    await page.getByRole('button', { name: /Pte.Kowalski.J/ }).click();
    await expect(page.getByText('Leads a fireteam well on main ops')).toHaveCount(0);
    await page.getByRole('textbox', { name: 'Filter by member, type or reviewer' }).fill('Fairbairn');
    await expect(page.getByRole('button', { name: /LCpl.Fairbairn.G/ })).toHaveCount(1);
    await expect(page.getByRole('button', { name: /Pte.Kowalski.J/ })).toHaveCount(0);
    await context.close();
});
