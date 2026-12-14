import { expect, test, type Page } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import { awaitingApi } from './awaiting-api';

type Credentials = { email: string; password: string };

function credentials(): Credentials {
    const file = process.env.E2E_ACCOUNT_FILE;
    if (!file) throw new Error('Set E2E_ACCOUNT_FILE to a JSON file holding a devLocal command account email and password');
    return JSON.parse(readFileSync(file, 'utf8')) as Credentials;
}

function watchErrors(page: Page): string[] {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(`page error: ${error.message}`));
    page.on('response', response => { if (response.status() >= 400 && !awaitingApi(response)) errors.push(`${response.request().method()} ${new URL(response.url()).pathname} ${response.status()}`); });
    return errors;
}

async function signIn(page: Page) {
    const account = credentials();
    await page.goto('/login');
    await page.getByLabel('Email Address').fill(account.email);
    await page.locator('#password').locator('..').click();
    await page.keyboard.type(account.password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL(/\/home$/);
}

const pick = async (page: Page, label: string, option: string | RegExp) => {
    await page.getByRole('dialog').getByRole('combobox', { name: label, exact: true }).click();
    await page.getByRole('option', { name: option }).first().click();
};

test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await signIn(page);
});

test('requests and archived history load from the API, and history filters', async ({ page }) => {
    const errors = watchErrors(page);
    const history = page.waitForResponse(response => response.url().includes('/commandrequests/history?page=1&pageSize=5'));
    await page.goto('/command/requests');
    await expect((await history).ok()).toBe(true);
    await expect(page.getByRole('heading', { name: /Waiting on you/ })).toBeVisible();
    await expect(page.getByRole('region', { name: 'History' }).locator('.hli')).toHaveCount(5);
    await page.getByRole('link', { name: 'All history' }).click();
    await expect(page.getByText(/^1 – 50 of /)).toBeVisible();
    const filtered = page.waitForResponse(response => response.url().includes('query=Transfer'));
    await page.getByLabel('Filter by member or type').fill('Transfer');
    const body = await (await filtered).json() as { totalCount: number };
    await expect(page.getByText(`of ${new Intl.NumberFormat('en-GB').format(body.totalCount)}`)).toBeVisible();
    expect(errors).toEqual([]);
});

test('a role request is created, listed, overridden to rejected and lands in history', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/command/requests');
    await page.getByRole('button', { name: 'New request' }).click();
    await page.getByRole('dialog').getByRole('tab', { name: 'Assign role' }).click();
    const reason = `e2e cmd-requests ${Date.now()}`;
    await page.getByRole('dialog').getByRole('combobox', { name: 'Recipients' }).fill('Pte.');
    await page.getByRole('option').first().click();
    await pick(page, 'New role', 'None');
    await page.getByRole('dialog').getByLabel('Reason').fill(reason);
    const listed = page.waitForResponse(response => new URL(response.url()).pathname === '/commandrequests' && response.request().method() === 'GET');
    await page.getByRole('dialog').locator('button[type=submit]').click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await listed;
    const card = page.getByRole('article').filter({ hasText: reason });
    await expect(card).toBeVisible();
    await card.getByRole('button', { name: 'Override' }).click();
    const patched = page.waitForResponse(response => response.request().method() === 'PATCH');
    await card.getByRole('menuitem', { name: 'Override reject' }).click();
    const patch = await patched;
    expect(patch.ok()).toBe(true);
    const id = new URL(patch.url()).pathname.split('/').pop() ?? '';
    if (process.env.E2E_CREATED_FILE) writeFileSync(process.env.E2E_CREATED_FILE, JSON.stringify({ commandRequest: id, reason }));
    expect(JSON.parse(patch.request().postData() ?? '{}')).toEqual({ reviewState: 1, overriden: true });
    await expect(card).toHaveCount(0);
    await page.goto(`/command/requests/history?filter=${encodeURIComponent(reason)}`);
    await expect(page.getByText(/Rejection overridden by/)).toBeVisible();
    expect(errors).toEqual([]);
});

test('update training adds a training record to a member and removes it again', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/command/requests');
    const openTraining = async () => {
        await page.getByRole('button', { name: 'New request' }).click();
        await page.getByRole('dialog').getByRole('tab', { name: 'Update training' }).click();
        await page.getByRole('dialog').getByRole('combobox', { name: 'Members' }).fill('Tester');
        await page.getByRole('option').first().click();
        await page.getByRole('dialog').getByRole('combobox', { name: 'Training' }).click();
        await page.getByRole('option').first().click();
    };
    await openTraining();
    const submit = page.getByRole('dialog').locator('button[type=submit]');
    await expect(submit).toHaveText('Add 1 training record');
    const added = page.waitForResponse(response => response.request().method() === 'PATCH' && response.url().endsWith('/accounts/training'));
    await submit.click();
    expect((await added).ok()).toBe(true);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await openTraining();
    await expect(submit).toHaveText('Add 0 training records');
    await expect(submit).toBeDisabled();
    await page.getByRole('dialog').getByRole('radio', { name: 'Remove' }).click();
    await expect(submit).toHaveText('Remove 1 training record');
    const removed = page.waitForResponse(response => response.request().method() === 'PATCH' && response.url().endsWith('/accounts/training'));
    await submit.click();
    const removal = await removed;
    expect(removal.ok()).toBe(true);
    expect(JSON.parse(removal.request().postData() ?? '{}')).toMatchObject({ remove: true });
    expect(errors).toEqual([]);
});
