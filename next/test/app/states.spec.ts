import { expect, test } from '@playwright/test';
import { delay, http, HttpResponse } from 'msw';
import { apiUrl, mockApi } from './mock-api';

test('a query shows loading, then its data', async ({ page }) => {
    await mockApi(page, { role: 'member', extra: [http.get(`${apiUrl}/records/slow`, async () => { await delay(800); return HttpResponse.json({ name: 'Iron Wake 2' }); })] });
    await page.goto('/__states?path=/records/slow');
    await expect(page.getByRole('status', { name: 'Loading' })).toBeVisible();
    await expect(page.getByTestId('record')).toHaveText('Iron Wake 2');
});

test('a failed query offers a retry that loads the data', async ({ page }) => {
    let fail = true;
    await mockApi(page, { role: 'member', extra: [http.get(`${apiUrl}/records/flaky`, () => fail ? HttpResponse.json({ error: 'The database is busy', statusCode: 500 }, { status: 500 }) : HttpResponse.json({ name: 'Saltmarsh 1' }))] });
    await page.goto('/__states?path=/records/flaky');
    await expect(page.getByRole('alert')).toContainText('The record did not load');
    await expect(page.getByRole('alert')).toContainText('The database is busy');
    fail = false;
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByTestId('record')).toHaveText('Saltmarsh 1');
});

test('a missing record shows not found with a way back', async ({ page }) => {
    await mockApi(page, { role: 'member', extra: [http.get(`${apiUrl}/records/gone`, () => HttpResponse.json({ error: 'Not found', statusCode: 404 }, { status: 404 }))] });
    await page.goto('/__states?path=/records/gone');
    await expect(page.locator('[data-state="not-found"]')).toContainText('Record not found');
    await page.getByRole('link', { name: /Back to home/ }).click();
    await expect(page).toHaveURL(/\/home$/);
});

test('a network failure retries twice before it shows the failed state', async ({ page }) => {
    let attempts = 0;
    await mockApi(page, { role: 'member' });
    await page.route(`${apiUrl}/records/offline`, route => { attempts++; return route.abort('connectionrefused'); });
    await page.goto('/__states?path=/records/offline');
    await expect(page.getByRole('alert')).toContainText('The record did not load', { timeout: 15_000 });
    expect(attempts).toBe(3);
});
