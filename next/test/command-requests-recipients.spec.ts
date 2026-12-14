import { expect, test } from '@playwright/test';
import { renderPage } from './render';

test('request submission count follows recipient edits', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/command-requests/Cmd-03-8-Request-filled', 1440, 900, false);
    await expect(page.getByRole('button', { name: 'Submit 2 requests' })).toBeVisible();
    await page.getByRole('button', { name: 'Remove Pte.Dunmore.W' }).click();
    await expect(page.getByRole('button', { name: 'Submit request', exact: true })).toBeVisible();
    await page.getByLabel('Recipients').fill('Pte.New.C');
    await page.getByLabel('Recipients').press('Enter');
    await expect(page.getByRole('button', { name: 'Submit 2 requests' })).toBeVisible();
    await context.close();
});

test('mobile request submission count follows recipient edits', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/command-requests/Mobile-41-Phone-Request-rank', 375, 812, false);
    await expect(page.getByRole('button', { name: 'Submit 2 requests' })).toBeVisible();
    await page.getByLabel('Recipients').fill('Pte.New.C');
    await page.getByLabel('Recipients').press('Enter');
    await expect(page.getByRole('button', { name: 'Submit 3 requests' })).toBeVisible();
    await page.getByRole('button', { name: 'Remove Pte.New.C' }).click();
    await expect(page.getByRole('button', { name: 'Submit 2 requests' })).toBeVisible();
    await context.close();
});
