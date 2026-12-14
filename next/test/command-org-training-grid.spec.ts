import { expect, test } from '@playwright/test';

test('multi-member training assignments toggle with click and Space', async ({ page }) => {
    await page.goto('/__boards/command/members');
    await page.getByRole('link', { name: 'add Add or remove' }).click();
    const members = page.getByRole('textbox', { name: 'Members', exact: true });
    await members.fill('Pte.Example.A');
    await members.press('Enter');
    const assignment = page.getByRole('checkbox', { name: 'Pte.Example.A: Fast Rope Qualified' });
    await expect(assignment).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByRole('button', { name: 'Add 4 training records' })).toBeVisible();
    await assignment.click();
    await expect(assignment).toHaveAttribute('aria-checked', 'false');
    await expect(page.getByRole('button', { name: 'Add 3 training records' })).toBeVisible();
    await assignment.press('Space');
    await expect(assignment).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByRole('button', { name: 'Add 4 training records' })).toBeEnabled();
    const training = page.locator('.cf').filter({ has: page.getByText('Training', { exact: true }) });
    while (await training.locator('button').count()) await training.locator('button').first().click();
    await expect(page.getByRole('button', { name: 'Add 0 training records' })).toBeDisabled();
});
