import { expect, test } from '@playwright/test';
import { mockApi } from '../mock-api';
import { personnelMocks } from './personnel-mocks';
import { currentLoas } from './fixtures';

test('the calendar places a London summer LOA on its civil day', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-07-01T10:00:00Z'));
    const loa = { ...currentLoas[0], name: 'Summer.Member', start: '2027-06-30T23:00:00Z', end: '2027-07-01T22:59:59Z' };
    const mocks = personnelMocks({ current: [loa], future: [] });
    await mockApi(page, { role: 'admin', extra: mocks.handlers });
    await page.goto('/personnel/loas');
    const row = page.getByTestId('loa-gantt').locator('.p4gr').filter({ hasText: 'Summer.Member' });
    await expect(row).toContainText('Thu 1 Jul');
});

for (const timezoneId of ['Europe/London', 'America/New_York', 'Australia/Sydney']) {
    test.describe(timezoneId, () => {
        test.use({ timezoneId });
        test('submits the same London summer day boundaries', async ({ page }) => {
            await page.clock.setFixedTime(new Date('2027-06-01T10:00:00Z'));
            const mocks = personnelMocks();
            await mockApi(page, { role: 'admin', extra: mocks.handlers });
            await page.goto('/personnel/loas');
            await page.getByRole('button', { name: 'New LOA' }).click();
            const dialog = page.getByRole('dialog', { name: 'New LOA' });
            await dialog.getByLabel('Reason').fill('Summer leave');
            await dialog.getByLabel('Start date').fill('01/07/2027');
            await dialog.getByLabel('End date (inclusive)').fill('01/07/2027');
            await dialog.getByRole('button', { name: 'Submit' }).click();
            await expect(dialog).toHaveCount(0);
            expect(mocks.recorded.find(call => call.path === '/commandrequests/create/loa')?.body).toMatchObject({ start: '2027-06-30T23:00:00.000Z', end: '2027-07-01T22:59:59.000Z' });
        });
    });
}
