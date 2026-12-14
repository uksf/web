import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { awaitingApi } from './awaiting-api';

type Credentials = { email: string; password: string };

function credentials(variable: string): Credentials {
    const file = process.env[variable];
    if (!file) throw new Error(`Set ${variable} to a JSON file holding a devLocal modpack account email and password`);
    return JSON.parse(readFileSync(file, 'utf8')) as Credentials;
}

function watch(page: Page) {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(`page error: ${error.message}`));
    page.on('response', response => { if (response.status() >= 400 && !awaitingApi(response)) errors.push(`${response.request().method()} ${new URL(response.url()).pathname} ${response.status()}`); });
    return errors;
}

async function signIn(page: Page, account: Credentials) {
    await page.goto('/login');
    await page.getByLabel('Email Address').fill(account.email);
    await page.locator('#password').locator('..').click();
    await page.keyboard.type(account.password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL(/\/home$/);
}

const loaded = (page: Page, path: string) => page.waitForResponse(response => new URL(response.url()).pathname === path && response.request().method() === 'GET');

test('a devLocal member reads the guide, releases, builds with their logs and the workshop', async ({ page }) => {
    test.setTimeout(180_000);
    const errors = watch(page);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await signIn(page, credentials('E2E_MEMBER_FILE'));

    await page.goto('/modpack');
    await expect(page).toHaveURL(/\/modpack\/guide$/);
    await expect(page.getByRole('navigation', { name: 'Modpack' }).getByRole('link')).toHaveText(['Guide', 'Releases', 'Dev builds', 'RC builds', 'Workshop']);

    const releases = loaded(page, '/modpack/releases');
    await page.getByRole('navigation', { name: 'Modpack' }).getByRole('link', { name: 'Releases' }).click();
    expect((await releases).status()).toBe(200);
    await expect(page).toHaveURL(/version=\d+\.\d+\.\d+/);
    const releaseLinks = page.getByRole('navigation', { name: 'Releases' }).getByRole('link');
    await expect(releaseLinks.first()).toBeVisible();
    const second = (await releaseLinks.nth(1).innerText()).split('\n')[0].trim();
    await releaseLinks.nth(1).click();
    await expect(page.getByRole('region', { name: `Release ${second}` })).toContainText('Released');
    await expect(page.getByRole('button', { name: /New release|Data export|Edit draft/ })).toHaveCount(0);

    const builds = loaded(page, '/modpack/builds');
    await page.getByRole('navigation', { name: 'Modpack' }).getByRole('link', { name: 'Dev builds' }).click();
    expect((await builds).status()).toBe(200);
    await expect(page).toHaveURL(/build=/);
    await expect(page.getByRole('button', { name: /New build|Rebuild|Cancel build/ })).toHaveCount(0);
    await page.getByRole('link', { name: 'Build log' }).click();
    await expect(page).toHaveURL(/log=true/);
    const steps = page.getByRole('navigation', { name: 'Build steps' }).getByRole('button');
    await expect(steps.first()).toBeVisible();
    await steps.first().click();
    await expect(page).toHaveURL(/step=1/);
    await expect(page.getByRole('log').first()).toBeVisible();

    const rcs = loaded(page, '/modpack/rcs');
    await page.getByRole('navigation', { name: 'Modpack' }).getByRole('link', { name: 'RC builds' }).click();
    expect((await rcs).status()).toBe(200);
    await expect(page).toHaveURL(/version=.*build=/);

    const workshop = loaded(page, '/workshop');
    await page.getByRole('navigation', { name: 'Modpack' }).getByRole('link', { name: 'Workshop' }).click();
    expect((await workshop).status()).toBe(200);
    const mods = page.getByTestId('workshop-mod');
    await expect(mods.first()).toBeVisible();
    const name = (await mods.first().getByRole('button').first().innerText()).trim();
    await page.getByRole('textbox', { name: 'Search mods' }).fill(name);
    await expect(page).toHaveURL(/filter=/);
    await expect(mods.first()).toContainText(name);
    await expect(page.getByRole('button', { name: /Install mod$/ })).toHaveCount(0);

    expect(errors).toEqual([]);
});

test('a devLocal admin opens the admin forms without changing the modpack', async ({ page }) => {
    test.setTimeout(180_000);
    const errors = watch(page);
    const writes: string[] = [];
    page.on('request', request => { if (request.method() !== 'GET' && new URL(request.url()).pathname.match(/^\/(modpack|workshop)/)) writes.push(`${request.method()} ${new URL(request.url()).pathname}`); });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await signIn(page, credentials('E2E_ADMIN_FILE'));

    const branches = loaded(page, '/github/branches');
    await page.goto('/modpack/builds-dev');
    await page.getByRole('button', { name: 'New build' }).click();
    const dialog = page.getByRole('dialog', { name: 'New build' });
    await dialog.getByLabel('Commit ID').fill('abc');
    await expect(dialog).toContainText('Commit ID format is invalid');
    await expect(dialog.getByRole('button', { name: 'Run' })).toBeDisabled();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
    expect([200, 500]).toContain((await branches).status());

    await page.goto('/modpack/releases');
    await expect(page.getByRole('button', { name: 'New release' })).toBeVisible();
    await page.getByRole('button', { name: 'New release' }).click();
    const release = page.getByRole('dialog', { name: 'New release' });
    await expect(release.getByRole('radio')).toHaveCount(3);
    await page.keyboard.press('Escape');
    await expect(release).toHaveCount(0);

    await page.goto('/modpack/workshop');
    await page.getByRole('button', { name: /Install mod$/ }).click();
    const install = page.getByRole('dialog', { name: 'Install a Workshop mod' });
    await expect(install.getByRole('button', { name: 'Install' })).toBeDisabled();
    await install.getByRole('button', { name: 'Cancel' }).click();
    await expect(install).toHaveCount(0);

    expect(writes).toEqual([]);
    expect(errors.filter(error => !error.startsWith('GET /github/branches'))).toEqual([]);
});
