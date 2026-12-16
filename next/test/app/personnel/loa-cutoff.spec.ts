import { expect, test } from '@playwright/test';
import { mockApi } from '../mock-api';
import { personnelMocks } from './personnel-mocks';

async function open(page: import('@playwright/test').Page, at: string, day: string) {
    await page.clock.install({ time: new Date(at) });
    const mocks = personnelMocks();
    await mockApi(page, { role: 'admin', extra: mocks.handlers });
    await page.goto('/personnel/loas');
    await page.getByRole('button', { name: 'New LOA' }).click();
    const dialog = page.getByRole('dialog', { name: 'New LOA' });
    await dialog.getByLabel('Reason').fill('Leave');
    await dialog.getByLabel('Start date').fill(day);
    await dialog.getByLabel('End date (inclusive)').fill(day);
    return { dialog, recorded: mocks.recorded };
}

test('submission after the London noon cutoff is marked late', async ({ page }) => {
    const { dialog, recorded } = await open(page, '2027-07-03T10:59:00Z', '03/07/2027');
    await page.clock.fastForward('02:00');
    await dialog.getByRole('button', { name: 'Submit' }).click();
    await expect(dialog).toHaveCount(0);
    expect(recorded.find(call => call.path === '/commandrequests/create/loa')?.body).toMatchObject({ late: true });
});

test('submission after London midnight rejects a newly past day', async ({ page }) => {
    const { dialog, recorded } = await open(page, '2027-06-30T22:59:00Z', '30/06/2027');
    await page.clock.fastForward('02:00');
    await dialog.getByRole('button', { name: 'Submit' }).click();
    await expect(dialog.getByText('Start date cannot be in the past')).toBeVisible();
    expect(recorded.filter(call => call.path === '/commandrequests/create/loa')).toEqual([]);
});
