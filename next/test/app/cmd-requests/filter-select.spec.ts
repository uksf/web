import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl } from '../mock-api';
import { openRequests } from './handlers';

const dialog = (page: Page) => page.getByRole('dialog', { name: 'New request' });
const roster = Array.from({ length: 30 }, (_, index) => ({ id: `m${index}`, displayName: `Pte.Member${String(index).padStart(2, '0')}.A` }));
const manyMembers = [http.get(`${apiUrl}/accounts/members`, () => HttpResponse.json(roster))];

test('the recipients list shows every member in a scrolling list and filters as you type', async ({ page }) => {
    await openRequests(page, {}, { extra: manyMembers });
    await page.getByRole('button', { name: 'New request' }).click();
    const input = dialog(page).getByRole('combobox', { name: 'Recipients' });
    await input.click();
    await expect(page.getByRole('option')).toHaveCount(30);
    const list = page.getByRole('listbox', { name: 'Recipients' });
    expect(await list.evaluate(element => element.scrollHeight > element.clientHeight)).toBe(true);
    await input.fill('member1');
    await expect(page.getByRole('option')).toHaveCount(10);
    await input.fill('member1 7');
    await expect(page.getByRole('option')).toHaveText(['Pte.Member17.A']);
});

test('a multi select shows Type to filter while open and keeps its chips', async ({ page }) => {
    await openRequests(page);
    await page.getByRole('button', { name: 'New request' }).click();
    const input = dialog(page).getByRole('combobox', { name: 'Recipients' });
    await expect(input).toHaveAttribute('placeholder', 'Add recipient');
    await input.click();
    await expect(input).toHaveAttribute('placeholder', 'Type to filter');
    await input.fill('Wren');
    await page.getByRole('option', { name: 'Pte.Wren.B' }).click();
    await expect(dialog(page).getByRole('button', { name: 'Remove Pte.Wren.B' })).toBeVisible();
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await input.click();
    await expect(input).toHaveAttribute('placeholder', 'Type to filter');
    await expect(page.getByRole('option', { name: 'Pte.Wren.B' })).toHaveCount(0);
    await dialog(page).getByRole('heading', { name: 'New request' }).click();
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await expect(input).toHaveAttribute('placeholder', 'Add recipient');
    await expect(dialog(page).getByRole('button', { name: 'Remove Pte.Wren.B' })).toBeVisible();
});

test('a single select filters, shows Type to filter while open and keeps the selection visible', async ({ page }) => {
    await openRequests(page);
    await page.getByRole('button', { name: 'New request' }).click();
    await dialog(page).getByRole('tab', { name: 'Assign role' }).click();
    await dialog(page).getByRole('combobox', { name: 'Recipients' }).click();
    await page.getByRole('option').first().click();
    const role = dialog(page).getByRole('combobox', { name: 'New role', exact: true });
    await expect(role).toHaveAttribute('placeholder', 'Select');
    await role.click();
    await expect(role).toHaveAttribute('placeholder', 'Type to filter');
    await expect(page.getByRole('option')).toHaveCount(4);
    await role.fill('sec');
    await expect(page.getByRole('option')).toHaveText(['Section 2IC']);
    await page.keyboard.press('Enter');
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await expect(role).toHaveValue('Section 2IC');
    await dialog(page).getByRole('heading', { name: 'New request' }).click();
    await role.click();
    await expect(role).toHaveValue('');
    await expect(role).toHaveAttribute('placeholder', 'Type to filter');
    await expect(page.getByRole('option', { name: 'Section 2IC' })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toBeVisible();
    await expect(role).toHaveValue('Section 2IC');
});
