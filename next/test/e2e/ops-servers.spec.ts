import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { awaitingApi } from './awaiting-api';

type Credentials = { email: string; password: string };

function credentials(): Credentials {
    const file = process.env.E2E_ACCOUNT_FILE;
    if (!file) throw new Error('Set E2E_ACCOUNT_FILE to a JSON file holding the devLocal superadmin account email and password');
    return JSON.parse(readFileSync(file, 'utf8')) as Credentials;
}

const voiceWithoutJob = (method: string, pathname: string, status: number) => method === 'GET' && status === 404 && /^\/npcvoices\/[^/]+\/job$/.test(pathname);

function watch(page: Page) {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(`page error: ${error.message}`));
    page.on('response', response => { if (response.status() >= 400 && !awaitingApi(response) && !voiceWithoutJob(response.request().method(), new URL(response.url()).pathname, response.status())) errors.push(`${response.request().method()} ${new URL(response.url()).pathname} ${response.status()}`); });
    return errors;
}

const answered = (page: Page, method: string, path: string | RegExp) => page.waitForResponse(response => {
    const pathname = new URL(response.url()).pathname;
    return response.request().method() === method && (typeof path === 'string' ? pathname === path : path.test(pathname));
});

async function signIn(page: Page) {
    const account = credentials();
    await page.goto('/login');
    await page.getByLabel('Email Address').fill(account.email);
    await page.locator('#password').locator('..').click();
    await page.keyboard.type(account.password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL(/\/home$/);
}

test('a devLocal admin adds, edits and deletes a server, and browses the NPC voices', async ({ page }) => {
    test.setTimeout(180_000);
    const errors = watch(page);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await signIn(page);

    const loaded = answered(page, 'GET', '/gameservers');
    await page.goto('/operations/servers');
    expect((await loaded).status()).toBe(200);
    const list = page.getByTestId('server-list');
    await expect(list.getByRole('link').nth(1)).toBeVisible();

    const name = `e2e ops-servers ${Date.now()}`;
    await page.getByRole('link', { name: /Add server/ }).first().click();
    const form = page.getByRole('form', { name: 'New server' });
    await form.getByLabel('Name', { exact: true }).fill(name);
    await form.getByLabel('Display name in the server browser').fill(`UKSF | ${name}`);
    await form.getByLabel('Port', { exact: true }).fill('2990');
    await form.getByLabel('API port').fill('9990');
    await form.getByRole('radio', { name: '3' }).click();
    await form.getByLabel('Profile name').fill('E2eServer');
    await form.getByLabel('Server password', { exact: true }).fill('e2e');
    await form.getByLabel('Admin password', { exact: true }).fill('e2e-admin');
    const added = answered(page, 'PUT', '/gameservers');
    await form.getByRole('button', { name: 'Add server' }).click();
    expect((await added).status()).toBe(200);
    await expect(form).toHaveCount(0);

    const row = list.getByRole('link', { name: new RegExp(name) });
    await expect(row).toBeVisible();
    await row.click();
    const detail = page.getByTestId('server-detail');
    await expect(detail).toContainText(name);
    await expect(detail).toContainText('Offline');

    await detail.getByRole('link', { name: 'Edit' }).click();
    const edit = page.getByRole('form', { name: `Edit ${name}` });
    await expect(edit.getByRole('radio', { name: '3' })).toHaveAttribute('aria-checked', 'true');
    await edit.getByRole('radio', { name: '1' }).click();
    const edited = answered(page, 'PATCH', '/gameservers');
    await edit.getByRole('button', { name: 'Save' }).click();
    expect((await edited).status()).toBe(200);
    await expect(detail).toBeVisible();
    await expect(detail.getByText('Headless clients').locator('..')).toContainText('1');

    await page.reload();
    await expect(detail).toContainText(name);
    await expect(detail.getByText('Headless clients').locator('..')).toContainText('1');

    await detail.getByRole('button', { name: `Delete ${name}` }).click();
    const deleted = answered(page, 'DELETE', /^\/gameservers\/[0-9a-f]{24}$/);
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete server' }).click();
    expect((await deleted).status()).toBe(200);
    await expect(list.getByRole('link', { name: new RegExp(name) })).toHaveCount(0);

    const voices = answered(page, 'GET', '/npcvoices');
    await page.getByRole('link', { name: 'NPCs', exact: true }).click();
    await expect(page).toHaveURL(/\/operations\/npcs/);
    expect((await voices).status()).toBe(200);
    const voiceList = page.getByTestId('voice-list');
    const first = voiceList.getByRole('link').nth(1);
    await expect(first).toBeVisible();
    const voiceName = (await first.locator('b').first().textContent()) ?? '';
    await page.getByLabel('Filter voices').fill(voiceName);
    await expect(voiceList.getByRole('link', { name: new RegExp(voiceName) }).first()).toBeVisible();
    await voiceList.getByRole('link', { name: new RegExp(voiceName) }).first().click();
    await expect(page.getByTestId('voice-detail')).toContainText(voiceName);

    expect(errors).toEqual([]);
});
