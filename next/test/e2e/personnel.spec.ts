import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { awaitingApi } from './awaiting-api';

type Credentials = { email: string; password: string };

function credentials(): Credentials {
    const file = process.env.E2E_ACCOUNT_FILE;
    if (!file) throw new Error('Set E2E_ACCOUNT_FILE to a JSON file holding the devLocal personnel account email and password');
    return JSON.parse(readFileSync(file, 'utf8')) as Credentials;
}

function watch(page: Page) {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(`page error: ${error.message}`));
    page.on('response', response => { if (response.status() >= 400 && !awaitingApi(response)) errors.push(`${response.request().method()} ${new URL(response.url()).pathname} ${response.status()}`); });
    return errors;
}

const ukDate = (offset: number) => new Date(Date.now() + offset * 86_400_000).toLocaleDateString('en-GB', { timeZone: 'Europe/London' });

async function signIn(page: Page) {
    const account = credentials();
    await page.goto('/login');
    await page.getByLabel('Email Address').fill(account.email);
    await page.locator('#password').locator('..').click();
    await page.keyboard.type(account.password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL(/\/home$/);
}

test('a devLocal personnel user reads the roster, files and deletes an LOA, and browses discharges', async ({ page }) => {
    test.setTimeout(180_000);
    const errors = watch(page);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await signIn(page);

    const roster = page.waitForResponse(response => new URL(response.url()).pathname === '/accounts/roster');
    await page.goto('/personnel/roster');
    expect((await roster).status()).toBe(200);
    const rows = page.getByTestId('personnel').locator('a.p1tr');
    await expect(rows.first()).toBeVisible();
    await expect(rows.first()).toHaveAttribute('href', /^\/profile\/[0-9a-f]{24}$/);

    await page.getByRole('navigation', { name: 'Personnel' }).getByRole('link', { name: 'LOAs' }).click();
    await expect(page).toHaveURL(/\/personnel\/loas$/);
    const reason = `e2e personnel ${Date.now()}`;
    await page.getByRole('button', { name: 'New LOA' }).click();
    const dialog = page.getByRole('dialog', { name: 'New LOA' });
    await dialog.getByLabel('Reason').fill(reason);
    await dialog.getByLabel('Start date').fill(ukDate(20));
    await dialog.getByLabel('End date (inclusive)').fill(ukDate(21));
    const created = page.waitForResponse(response => new URL(response.url()).pathname === '/commandrequests/create/loa');
    await dialog.getByRole('button', { name: 'Submit' }).click();
    expect((await created).status()).toBe(200);
    await expect(dialog).toHaveCount(0);

    await page.getByRole('combobox', { name: 'People' }).click();
    await page.getByRole('option', { name: 'Mine' }).click();
    const gantt = page.getByTestId('loa-gantt');
    await gantt.getByRole('button', { name: /Verify/ }).first().click();
    await expect(gantt.getByText(reason)).toBeVisible();
    await gantt.getByRole('button', { name: 'Delete' }).click();
    const deleted = page.waitForResponse(response => response.request().method() === 'DELETE' && new URL(response.url()).pathname.startsWith('/loa/'));
    await page.getByRole('button', { name: 'Delete LOA' }).click();
    expect((await deleted).status()).toBe(200);
    await expect(page.getByText(reason)).toHaveCount(0);

    const discharges = page.waitForResponse(response => new URL(response.url()).pathname === '/discharges');
    await page.getByRole('navigation', { name: 'Personnel' }).getByRole('link', { name: 'Discharges' }).click();
    expect((await discharges).status()).toBe(200);
    const first = page.locator('button.p1dr').first();
    await expect(first).toBeVisible();
    const name = (await first.locator('b').textContent()) ?? '';
    await page.getByRole('searchbox', { name: 'Filter discharges' }).fill(name);
    await expect(page).toHaveURL(new RegExp(`filter=${encodeURIComponent(name).replace(/\./g, '\\.')}`));
    await page.locator('button.p1dr', { hasText: name }).first().click();
    await expect(page.getByRole('link', { name: 'View profile' })).toHaveAttribute('href', /^\/profile\/[0-9a-f]{24}$/);

    expect(errors).toEqual([]);
    await page.getByRole('button', { name: 'Profile menu' }).click();
    await page.getByRole('menuitem', { name: /Sign out/ }).click();
    await expect(page).toHaveURL(/\/login$/);
});
