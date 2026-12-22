import { expect, test } from '@playwright/test';
import { mockApi } from '../mock-api';
import { personnelMocks } from './personnel-mocks';

test('phone date input accepts digits and explains invalid calendar dates', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.clock.setFixedTime(new Date('2027-01-01T10:00:00Z'));
    const mocks = personnelMocks();
    await mockApi(page, { role: 'admin', extra: mocks.handlers });
    await page.goto('/personnel/loas');
    await page.getByRole('button', { name: 'New LOA' }).click();
    const dialog = page.getByRole('dialog', { name: 'New LOA' });
    const start = dialog.getByLabel('Start date');
    const end = dialog.getByLabel('End date (inclusive)');
    await dialog.getByLabel('Reason').fill('Leave');
    await start.fill('31022027');
    await expect(dialog.getByText('Enter a valid date (dd/mm/yyyy)')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Submit' })).toBeDisabled();
    await start.fill('01072027');
    await end.fill('01072027');
    await expect(start).toHaveValue('01/07/2027');
    await expect(end).toHaveValue('01/07/2027');
    await dialog.getByRole('button', { name: 'Submit' }).click();
    await expect(dialog).toHaveCount(0);
    expect(mocks.recorded.find(call => call.path === '/commandrequests/create/loa')?.body).toMatchObject({ start: '2027-06-30T23:00:00.000Z' });
});
