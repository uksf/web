import { expect, test } from '@playwright/test';

test('phone training request edits members and toggles assignments', async ({ page }) => {
    await page.goto('/__boards/command/phone/training-request');
    const assignment = page.getByRole('checkbox', { name: 'Sgt.Holloway.P: Night Vision' });
    await expect(assignment).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByRole('button', { name: 'Add 2 training records' })).toBeEnabled();
    await assignment.click();
    await expect(assignment).toHaveAttribute('aria-checked', 'false');
    await expect(page.getByRole('button', { name: 'Add 1 training records' })).toBeVisible();
    await assignment.press('Space');
    await expect(assignment).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByRole('button', { name: 'Add 2 training records' })).toBeVisible();
    const members = page.getByRole('textbox', { name: 'Members', exact: true });
    await members.fill('Pte.Example.A');
    await members.press('Enter');
    await expect(page.getByRole('button', { name: 'Pte.Example.A close' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add 4 training records' })).toBeVisible();
    for (const checkbox of await page.getByRole('checkbox').all()) {
        if (await checkbox.getAttribute('aria-checked') === 'true') await checkbox.click();
    }
    await expect(page.getByRole('button', { name: 'Add 0 training records' })).toBeDisabled();
});
