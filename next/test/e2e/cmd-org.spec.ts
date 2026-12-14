import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { awaitingApi } from './awaiting-api';

type Credentials = { email: string; password: string };

const stamp = Date.now().toString(36).toUpperCase();

function credentials(): Credentials {
    const file = process.env.E2E_ACCOUNT_FILE;
    if (!file) throw new Error('Set E2E_ACCOUNT_FILE to a JSON file holding the devLocal admin test account email and password');
    return JSON.parse(readFileSync(file, 'utf8')) as Credentials;
}

async function signIn(page: Page) {
    const account = credentials();
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto('/login');
    await page.getByLabel('Email Address').fill(account.email);
    await page.locator('#password').locator('..').click();
    await page.keyboard.type(account.password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL(/\/home$/);
}

function apiFailures(page: Page): string[] {
    const failures: string[] = [];
    page.on('response', response => { if (response.status() >= 400 && !awaitingApi(response)) failures.push(`${response.request().method()} ${response.url()} ${response.status()}`); });
    return failures;
}

test.beforeEach(async ({ page }) => { await signIn(page); });

test('a rank is added, edited and deleted on the local API', async ({ page }) => {
    const failures = apiFailures(page);
    const name = `E2E Rank ${stamp}`;
    await page.goto('/command/ranks');
    await page.getByRole('button', { name: 'Add rank' }).first().click();
    const form = page.getByRole('form', { name: 'New rank' });
    await form.getByLabel('Name').fill(name);
    await form.getByLabel('Abbreviation').fill(`E${stamp}`);
    await form.getByRole('button', { name: 'Add' }).click();
    await expect(page.getByRole('button', { name: `Edit ${name}`, exact: true })).toBeVisible();
    await page.getByRole('button', { name: `Edit ${name}`, exact: true }).click();
    const edit = page.getByRole('form', { name: `Edit ${name}` });
    await edit.getByLabel('Abbreviation').fill(`F${stamp}`);
    await edit.getByRole('button', { name: 'Save' }).click();
    await page.reload();
    await expect(page.getByText(`F${stamp}`)).toBeVisible();
    await page.getByRole('button', { name: `Delete ${name}`, exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Delete rank' }).click();
    await expect(page.getByRole('button', { name: `Edit ${name}`, exact: true })).toHaveCount(0);
    expect(failures).toEqual([]);
});

test('a role is added and deleted on the local API', async ({ page }) => {
    const failures = apiFailures(page);
    const name = `E2E Role ${stamp}`;
    await page.goto('/command/roles');
    await page.getByRole('button', { name: 'New role name' }).click();
    const form = page.getByRole('form', { name: 'New role' });
    await form.getByLabel('Role name').fill(name);
    await form.getByRole('button', { name: 'Add' }).click();
    await expect(page.getByTestId('role-row').filter({ hasText: name })).toHaveCount(1);
    await page.reload();
    await page.getByRole('button', { name: `Delete ${name}`, exact: true }).click();
    const dialog = page.getByRole('dialog', { name: `Delete ${name}?` });
    await expect(dialog).toContainText('No members have this role');
    await dialog.getByRole('button', { name: 'Delete role' }).click();
    await expect(page.getByTestId('role-row').filter({ hasText: name })).toHaveCount(0);
    expect(failures).toEqual([]);
});

test('a training is added, edited and deleted on the local API', async ({ page }) => {
    const failures = apiFailures(page);
    const name = `E2E Training ${stamp}`;
    await page.goto('/command/training');
    await page.getByRole('button', { name: 'Add training' }).first().click();
    const form = page.getByRole('form', { name: 'New training' });
    await form.getByLabel('Training', { exact: true }).fill(name);
    await form.getByLabel('Short name').fill(`E2E ${stamp}`);
    await form.getByRole('button', { name: 'Add' }).click();
    await expect(page.getByTestId('training-row').filter({ hasText: name })).toHaveCount(1);
    await page.getByRole('button', { name: `Edit ${name}`, exact: true }).click();
    const edit = page.getByRole('form', { name: `Edit ${name}` });
    await edit.getByLabel('TeamSpeak').fill('9999');
    await edit.getByRole('button', { name: 'Save' }).click();
    await page.reload();
    await expect(page.getByTestId('training-row').filter({ hasText: name })).toContainText('9999');
    await page.getByRole('button', { name: `Delete ${name}`, exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Delete training' }).click();
    await expect(page.getByTestId('training-row').filter({ hasText: name })).toHaveCount(0);
    expect(failures).toEqual([]);
});

test('a unit is added under a parent, edited and deleted on the local API', async ({ page }) => {
    const failures = apiFailures(page);
    const name = `E2E Unit ${stamp}`;
    await page.goto('/command/units');
    await page.getByRole('button', { name: 'Add unit' }).first().click();
    const form = page.getByRole('form', { name: 'New unit' });
    await form.getByLabel('Unit name').fill(name);
    await form.getByLabel('Short name', { exact: true }).fill(`E2E${stamp}`);
    await form.getByRole('combobox', { name: 'Parent unit' }).click();
    await page.getByRole('option').first().click();
    await form.getByRole('button', { name: 'Add unit' }).click();
    await expect(form).toHaveCount(0);
    await page.reload();
    await page.getByRole('button', { name, exact: true }).click();
    const edit = page.getByRole('form', { name: `Edit ${name}` });
    await edit.getByLabel('Callsign').fill('Testbed');
    await edit.getByRole('button', { name: 'Save' }).click();
    await expect(edit).toHaveCount(0);
    await page.reload();
    await page.getByRole('button', { name, exact: true }).click();
    await expect(page.getByRole('form', { name: `Edit ${name}` }).getByLabel('Callsign')).toHaveValue('Testbed');
    await page.getByRole('button', { name: 'Delete unit' }).click();
    await page.getByRole('dialog', { name: `Delete ${name}` }).getByRole('button', { name: 'Delete unit' }).click();
    await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0);
    expect(failures).toEqual([]);
});

test('a member qualification switch saves on the local API and is put back', async ({ page }) => {
    const failures = apiFailures(page);
    await page.goto('/command/members');
    await page.getByTestId('member-row').first().click();
    await expect(page).toHaveURL(/member=/);
    const engineer = page.getByTestId('member-detail').getByRole('switch', { name: 'Engineer' });
    const before = await engineer.getAttribute('aria-checked');
    const saved = page.waitForResponse(response => response.request().method() === 'PUT' && response.url().includes('/qualifications'));
    await engineer.click();
    expect((await saved).ok()).toBe(true);
    await page.reload();
    await expect(page.getByTestId('member-detail').getByRole('switch', { name: 'Engineer' })).toHaveAttribute('aria-checked', before === 'true' ? 'false' : 'true');
    const restored = page.waitForResponse(response => response.request().method() === 'PUT' && response.url().includes('/qualifications'));
    await page.getByTestId('member-detail').getByRole('switch', { name: 'Engineer' }).click();
    expect((await restored).ok()).toBe(true);
    expect(failures).toEqual([]);
});
