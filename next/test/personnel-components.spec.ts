import { expect, test } from '@playwright/test';
import { renderPage } from './render';

test('discharge filter narrows the list and a row expands its history', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/personnel/discharges', 1440, 940, false);
    const rows = page.locator('.p1dl > [role="button"]');
    await expect(rows).toHaveCount(15);
    await page.getByLabel('Filter discharges').fill('roy');
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toHaveAttribute('aria-expanded', 'false');
    await rows.first().click();
    await expect(rows.first()).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('.p1dl .p1dx')).toHaveCount(1);
    await context.close();
});

test('new LOA blocks an end date before the start date until it is corrected', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/personnel/loas/new/invalid', 1440, 900, false);
    const submit = page.getByRole('button', { name: 'Submit' });
    const end = page.getByLabel('End date (inclusive)');
    await expect(submit).toBeDisabled();
    await expect(end).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByText('End date cannot be before start date')).toBeVisible();
    await end.fill('31/10/2026');
    await expect(end).not.toHaveAttribute('aria-invalid');
    await expect(submit).toBeEnabled();
    await context.close();
});

test('late LOA emergency checkbox toggles from the keyboard', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/personnel/loas/new/late', 375, 812, false);
    const emergency = page.getByRole('checkbox', { name: 'Emergency' });
    await expect(emergency).toHaveAttribute('aria-checked', 'false');
    await emergency.focus();
    await page.keyboard.press('Space');
    await expect(emergency).toHaveAttribute('aria-checked', 'true');
    await context.close();
});

test('LOA date range select picks an option from its listbox', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/personnel/loas', 1440, 1140, false);
    const dates = page.getByRole('combobox', { name: 'Dates' });
    await expect(dates).toContainText('All dates');
    await dates.click();
    await expect(dates).toHaveAttribute('aria-expanded', 'true');
    await page.getByRole('option', { name: 'Next op' }).click();
    await expect(dates).toHaveAttribute('aria-expanded', 'false');
    await expect(dates).toContainText('Next op');
    await context.close();
});
