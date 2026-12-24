import { expect, test } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl } from '../mock-api';
import { openRequests } from './handlers';

test('held training must load before records can be edited and retries failures', async ({ page }) => {
    let attempts = 0;
    const extra = [http.get(`${apiUrl}/accounts/training`, async () => {
        attempts++;
        if (attempts <= 2) {
            await new Promise(resolve => setTimeout(resolve, 1500));
            return HttpResponse.json({ error: 'Training lookup unavailable' }, { status: 500 });
        }
        return HttpResponse.json([{ id: 'ellingham', trainings: ['fastrope'] }, { id: 'dunmore', trainings: [] }]);
    })];
    await openRequests(page, {}, { extra });
    await page.getByRole('button', { name: 'New request' }).click();
    const dialog = page.getByRole('dialog', { name: 'New request' });
    await dialog.getByRole('tab', { name: 'Update training' }).click();
    for (const name of ['Pte.Ellingham.O', 'Pte.Dunmore.W']) {
        await dialog.getByRole('combobox', { name: 'Members' }).fill(name);
        await page.getByRole('option', { name }).click();
    }
    await dialog.getByRole('combobox', { name: 'Training' }).fill('Fast Rope Qualified');
    await page.getByRole('option', { name: 'Fast Rope Qualified' }).click();
    await expect(dialog.getByText('Loading held training')).toBeVisible();
    await expect(dialog.locator('button[type=submit]')).toBeDisabled();
    await expect(dialog.getByRole('group', { name: 'Training records' })).toHaveCount(0);
    await expect(dialog.getByText('Held training did not load: Training lookup unavailable')).toBeVisible();
    await dialog.getByRole('button', { name: 'Retry held training' }).click();
    await expect(dialog.getByText('Has it')).toBeVisible();
    await expect(dialog.locator('button[type=submit]')).toBeEnabled();
});

test('an incomplete held-training response cannot enable editing', async ({ page }) => {
    const extra = [http.get(`${apiUrl}/accounts/training`, () => HttpResponse.json([]))];
    await openRequests(page, {}, { extra });
    await page.getByRole('button', { name: 'New request' }).click();
    const dialog = page.getByRole('dialog', { name: 'New request' });
    await dialog.getByRole('tab', { name: 'Update training' }).click();
    await dialog.getByRole('combobox', { name: 'Members' }).fill('Pte.Ellingham.O');
    await page.getByRole('option', { name: 'Pte.Ellingham.O' }).click();
    await dialog.getByRole('combobox', { name: 'Training' }).fill('Fast Rope Qualified');
    await page.getByRole('option', { name: 'Fast Rope Qualified' }).click();
    await expect(dialog.getByText('Held training did not load: Response omitted selected members')).toBeVisible();
    await expect(dialog.locator('button[type=submit]')).toBeDisabled();
    await expect(dialog.getByRole('group', { name: 'Training records' })).toHaveCount(0);
});
