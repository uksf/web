import { expect, test } from '@playwright/test';

test('Chromium constrains text input overflow despite explicit hidden', async ({ page }) => {
    await page.setContent('<div style="overflow:hidden!important"></div><input style="overflow:hidden!important">');
    expect(await page.locator('div').evaluate(element => [getComputedStyle(element).overflowInline, getComputedStyle(element).overflowBlock])).toEqual(['hidden', 'hidden']);
    expect(await page.locator('input').evaluate(element => [getComputedStyle(element).overflowInline, getComputedStyle(element).overflowBlock])).toEqual(['clip', 'clip']);
});

test('workshop search exposes a real text input', async ({ page }) => {
    await page.goto('/__boards/modpack/workshop');
    const field = page.locator('.inp2 > input');
    await expect(field).toBeVisible();
    await field.fill('ACE');
    await expect(field).toHaveValue('ACE');
});

test('release version radios respond to click and Space', async ({ page }) => {
    await page.goto('/__boards/modpack/releases/new');
    const major = page.getByRole('radio', { name: '6.0.0 Major' });
    await major.click();
    await expect(major).toBeChecked();
    const minor = page.getByRole('radio', { name: '5.25.0 Minor' });
    await minor.focus();
    await page.keyboard.press('Space');
    await expect(minor).toBeChecked();
    await expect(major).not.toBeChecked();
});

test('build selectors open and close using the select-only keyboard pattern', async ({ page }) => {
    await page.goto('/__boards/modpack/dev-builds/new');
    const configuration = page.getByRole('combobox', { name: 'Configuration' });
    await configuration.focus();
    await page.keyboard.press('ArrowDown');
    await expect(configuration).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('option', { name: 'Development' })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Enter');
    await expect(configuration).toHaveAttribute('aria-expanded', 'false');
    await expect(configuration).toHaveText('Developmentarrow_drop_down');
    await page.getByRole('combobox', { name: 'Branch' }).click();
    await expect(page.getByRole('option', { name: 'main' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await page.getByRole('checkbox', { name: 'Force ACE build' }).check();
    await expect(page.getByRole('checkbox', { name: 'Force ACE build' })).toBeChecked();
    await page.getByRole('checkbox', { name: 'Force ACE build' }).focus();
    await page.keyboard.press('Space');
    await expect(page.getByRole('checkbox', { name: 'Force ACE build' })).not.toBeChecked();
    await page.getByLabel('Commit ID').fill('3f9c2ab');
    await expect(page.getByLabel('Commit ID')).toHaveValue('3f9c2ab');
});
