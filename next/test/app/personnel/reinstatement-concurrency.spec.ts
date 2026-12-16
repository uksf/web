import { expect, test } from '@playwright/test';
import { mockApi } from '../mock-api';
import { personnelMocks } from './personnel-mocks';

test('concurrent reinstatements clear both pending rows when the first fails last', async ({ page }) => {
    const mocks = personnelMocks({ reinstateDelay: { 'dc-1': 2000, 'dc-3': 500 }, reinstateFail: 'dc-1' });
    await mockApi(page, { role: 'admin', extra: mocks.handlers });
    await page.goto('/personnel/discharges');
    await page.getByRole('button', { name: /Hollins\.B/ }).click();
    await page.getByRole('button', { name: 'Reinstate', exact: true }).click();
    await page.getByRole('button', { name: /Monteith\.G/ }).click();
    await page.getByRole('button', { name: 'Reinstate', exact: true }).click();
    await expect(page.getByRole('button', { name: /Monteith\.G/ })).toContainText('Has been reinstated once (Current Member)');
    const error = page.getByRole('dialog', { name: 'Failed to reinstate Hollins.B as a member: Reinstatement refused for dc-1' });
    await expect(error).toBeVisible();
    await error.getByRole('button', { name: 'Close' }).click();
    await page.getByRole('button', { name: /Hollins\.B/ }).click();
    await expect(page.getByRole('button', { name: 'Reinstate', exact: true })).toBeEnabled();
});
