import { expect, test } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl } from '../mock-api';
import { openRequests } from './handlers';

test('recipient and role lookup failures are visible and retryable', async ({ page }) => {
    let membersFail = true;
    let rolesFail = true;
    const extra = [
        http.get(`${apiUrl}/accounts/members`, () => membersFail ? HttpResponse.json({ error: 'Members unavailable', statusCode: 400 }, { status: 400 }) : HttpResponse.json([{ id: 'ellingham', displayName: 'Pte.Ellingham.O' }])),
        http.get(`${apiUrl}/roles`, () => rolesFail ? HttpResponse.json({ error: 'Roles unavailable', statusCode: 400 }, { status: 400 }) : HttpResponse.json({ roles: [{ name: 'Signaller' }] }))
    ];
    await openRequests(page, {}, { extra });
    await page.getByRole('button', { name: 'New request' }).click();
    const dialog = page.getByRole('dialog', { name: 'New request' });
    await dialog.getByRole('tab', { name: 'Assign role' }).click();
    await expect(dialog.getByText('Recipients did not load: Members unavailable')).toBeVisible();
    await expect(dialog.getByText('Roles did not load: Roles unavailable')).toBeVisible();
    await expect(dialog.locator('button[type=submit]')).toBeDisabled();
    membersFail = false;
    rolesFail = false;
    await dialog.getByRole('button', { name: 'Retry Recipients' }).click();
    await dialog.getByRole('button', { name: 'Retry Roles' }).click();
    await dialog.getByRole('combobox', { name: 'Recipients' }).fill('Pte.Ellingham.O');
    await page.getByRole('option', { name: 'Pte.Ellingham.O' }).click();
    await dialog.getByRole('combobox', { name: 'New role' }).fill('Signaller');
    await page.getByRole('option', { name: 'Signaller' }).click();
    await dialog.getByLabel('Reason').fill('Assignment');
    await expect(dialog.locator('button[type=submit]')).toBeEnabled();
});

test('training option failure is retryable on phones', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    let failing = true;
    const extra = [http.get(`${apiUrl}/trainings`, () => failing ? HttpResponse.json({ error: 'Training unavailable', statusCode: 400 }, { status: 400 }) : HttpResponse.json([{ id: 'fastrope', name: 'Fast Rope Qualified' }]))];
    await openRequests(page, {}, { extra });
    await page.getByRole('button', { name: 'New request' }).click();
    await page.getByRole('button', { name: 'Update training' }).click();
    const dialog = page.getByRole('dialog', { name: 'Update training' });
    await expect(dialog.getByText('Training did not load: Training unavailable')).toBeVisible();
    failing = false;
    await dialog.getByRole('button', { name: 'Retry Training' }).click();
    await dialog.getByRole('combobox', { name: 'Members' }).click();
    await page.getByRole('option').first().click();
    await dialog.getByRole('combobox', { name: 'Training' }).fill('Fast Rope Qualified');
    await expect(page.getByRole('option', { name: 'Fast Rope Qualified' })).toBeVisible();
});
