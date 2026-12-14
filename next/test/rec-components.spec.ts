import { expect, test } from '@playwright/test';
import { renderPage } from './render';

test('taking applications switch toggles by click and Space', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/recruitment', 1440, 1400, false);
    const toggle = page.getByRole('switch', { name: 'Take applications' });
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByText('You are taking applications')).toBeVisible();
    await toggle.focus();
    await page.keyboard.press(' ');
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    await context.close();
});

test('recruiter select follows the select-only keyboard pattern', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/recruitment/tom', 1440, 900, false);
    const select = page.getByRole('combobox', { name: 'SR1' });
    await expect(select).toContainText('Sgt.Thackeray.B');
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await select.focus();
    await page.keyboard.press('ArrowDown');
    await expect(select).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('End');
    const last = page.getByRole('option').last();
    const lastName = await last.textContent();
    await page.keyboard.press('Enter');
    await expect(select).toHaveAttribute('aria-expanded', 'false');
    await expect(select).toContainText(lastName ?? '');
    await context.close();
});

test('reject opens a confirmation dialog that cancel closes', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/recruitment/tom', 1440, 900, false);
    await page.locator('.rvh').getByRole('button', { name: 'Reject' }).click();
    const dialog = page.getByRole('dialog', { name: 'Reject Tom Mercer?' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await context.close();
});

test('ORBAT nodes link to their unit pages', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/units', 1900, 1200, false);
    await expect(page.getByRole('link', { name: /^Air Troop Kestrel/ })).toHaveAttribute('href', '/units/unit/air-troop');
    await expect(page.getByRole('link', { name: 'Secondary ORBAT' })).toHaveAttribute('href', '/units/secondary');
    await context.close();
});

test('unit page shows chain of command and parent from fixture data', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/units/unit/air-troop', 1440, 900, false);
    await expect(page.getByRole('heading', { name: 'Air Troop' })).toBeVisible();
    await expect(page.locator('.u6fx')).toContainText('Kestrel');
    await expect(page.getByRole('link', { name: 'Strike Element' }).last()).toHaveAttribute('href', '/units/unit/strike-element');
    await expect(page.locator('.u6cc b')).toHaveText(['Lt.Varley.M', 'Sgt.Thackeray.B', 'Cpl.Whitlock.S']);
    await context.close();
});

test('unknown unit shows the shared not-found state', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/units/unit/nope', 1440, 900, false);
    await expect(page.getByText('Unit not found')).toBeVisible();
    await context.close();
});
