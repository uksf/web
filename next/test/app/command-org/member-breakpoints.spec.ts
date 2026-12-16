import { expect, test } from '@playwright/test';
import { mockCommand } from './command-mock';

test('member layout follows phone and tablet boundaries when resized', async ({ page }) => {
    await mockCommand(page);
    await page.setViewportSize({ width: 639, height: 800 });
    await page.goto('/command/members');
    await expect(page.getByTestId('members')).toHaveClass(/mFp/);
    await page.setViewportSize({ width: 640, height: 800 });
    await expect(page.getByTestId('members')).not.toHaveClass(/mFp/);
    await expect(page.getByRole('combobox', { name: 'Member', exact: true })).toBeVisible();
    await page.setViewportSize({ width: 1023, height: 800 });
    await expect(page.getByRole('combobox', { name: 'Member', exact: true })).toBeVisible();
    await page.setViewportSize({ width: 1024, height: 800 });
    await expect(page.getByRole('combobox', { name: 'Member', exact: true })).toHaveCount(0);
    await expect(page.getByTestId('member-detail')).toBeVisible();
});
