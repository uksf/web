import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

type Credentials = { email: string; password: string };
type Variable = { key: string; item: unknown };

const accountFolder = process.env.E2E_ACCOUNT_DIR ?? join(homedir(), '.local/state/uksf-rebuild/e2e');
const account = (role: 'admin' | 'member'): Credentials => JSON.parse(readFileSync(join(accountFolder, `admin-${role}.json`), 'utf8')) as Credentials;
const prefix = 'E2E_ADMIN_';
const key = `${prefix}${Date.now().toString(36).toUpperCase()}`;

async function signIn(page: Page, role: 'admin' | 'member') {
    const { email, password } = account(role);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/login');
    await page.getByLabel('Email Address').fill(email);
    await page.locator('#password').locator('..').click();
    await page.keyboard.type(password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL(/\/home$/);
}

async function onlyOwnVariables(page: Page) {
    const api = new URL(process.env.E2E_API_URL ?? 'http://localhost:5500').origin;
    await page.route(url => url.origin === api && /^\/variables(\/[^/]*)?$/.test(url.pathname), async route => {
        const response = await route.fetch();
        const body: unknown = await response.json().catch(() => null);
        const own = Array.isArray(body) ? (body as Variable[]).filter(variable => variable.key.startsWith(prefix)) : body;
        await route.fulfill({ response, json: own });
    });
}

test('admin opens every admin page and each loads from the API', async ({ page }) => {
    test.setTimeout(120_000);
    const failures: string[] = [];
    page.on('response', response => { if (response.status() >= 500) failures.push(`${response.request().method()} ${new URL(response.url()).pathname} ${response.status()}`); });
    await onlyOwnVariables(page);
    await signIn(page, 'admin');
    const pages: [string, RegExp][] = [
        ['/admin/audit', /\/logging\/audit/], ['/admin/errors', /\/logging\/error/], ['/admin/logs', /\/logging\/basic/], ['/admin/discord', /\/logging\/discord/],
        ['/admin/variables', /\/variables$/], ['/admin/backups', /\/backups\/entries/], ['/admin/channels', /\/discord\/channelContents/], ['/admin/resources', /\/resources\/live/]
    ];
    for (const [path, call] of pages) {
        const loaded = page.waitForResponse(response => call.test(new URL(response.url()).pathname) && response.request().method() === 'GET');
        await page.goto(path);
        expect((await loaded).status(), path).toBe(200);
        await expect(page.getByTestId('admin'), path).toBeVisible();
    }
    await page.goto('/admin/audit');
    await expect(page.locator('.lr:not(.lh)').first()).toBeVisible();
    await page.goto('/admin/tools');
    const invalidate = page.waitForResponse(response => new URL(response.url()).pathname.endsWith('/data/invalidate'));
    await page.getByRole('button', { name: 'Run Invalidate Data Caches' }).click();
    expect((await invalidate).status()).toBe(200);
    await page.goto('/admin/backups');
    const tree = page.waitForResponse(response => new URL(response.url()).pathname.endsWith('/backups/tree'));
    await expect(page.getByRole('heading', { name: /Backed up/ })).toBeVisible();
    expect((await tree).ok()).toBe(true);
    expect(failures).toEqual([]);
});

test('admin adds, edits and deletes their own variable', async ({ page }) => {
    await onlyOwnVariables(page);
    await signIn(page, 'admin');
    await page.goto('/admin/variables');
    await page.getByRole('textbox', { name: 'Key', exact: true }).fill(key);
    await page.getByRole('textbox', { name: 'Item', exact: true }).fill('first');
    const added = page.waitForResponse(response => response.request().method() === 'PUT' && new URL(response.url()).pathname.endsWith('/variables'));
    await page.getByRole('button', { name: 'Add variable' }).click();
    expect((await added).ok()).toBe(true);
    await page.getByRole('textbox', { name: 'Find a key or value' }).fill(key.toLowerCase());
    await expect(page.getByText(key, { exact: true })).toBeVisible();
    await page.getByRole('button', { name: `Edit ${key}` }).click();
    await page.getByRole('textbox', { name: `Value of ${key}` }).fill('second');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('.vr').filter({ hasText: key })).toContainText('second');
    await page.reload();
    await page.getByRole('textbox', { name: 'Find a key or value' }).fill(key.toLowerCase());
    await expect(page.getByText('second', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: `Delete ${key}` }).click();
    await page.getByRole('dialog', { name: `Delete ${key}` }).getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByText(key, { exact: true })).toHaveCount(0);
    await page.reload();
    await page.getByRole('textbox', { name: 'Find a key or value' }).fill(key.toLowerCase());
    await expect(page.getByText(key, { exact: true })).toHaveCount(0);
});

test('a member is sent away from Admin', async ({ page }) => {
    await signIn(page, 'member');
    await page.goto('/admin/audit');
    await expect(page).toHaveURL(/\/home$/);
    await expect(page.getByTestId('side-nav').getByRole('link', { name: /Admin/ })).toHaveCount(0);
});
