import { expect, test, type Page, type Response } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { deepLinks } from '../../src/app/route-paths';
import { everyPath } from '../route-inventory';
import { awaitingApi } from './awaiting-api';

type Credentials = { email: string; password: string };

function credentials(): Credentials {
    const file = process.env.E2E_ACCOUNT_FILE;
    if (!file) throw new Error('Set E2E_ACCOUNT_FILE to a JSON file holding the devLocal test account email and password');
    return JSON.parse(readFileSync(file, 'utf8')) as Credentials;
}

const fabricatedIds = [/sample-/, /^\/steamcode\/1$/];

function refusedFabricatedId(response: Response): boolean {
    const path = new URL(response.url()).pathname;
    return fabricatedIds.some(pattern => pattern.test(path));
}

function collectErrors(page: Page): string[] {
    const errors: string[] = [];
    page.on('console', message => { if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) errors.push(`${page.url()} console: ${message.text()}`); });
    page.on('pageerror', error => errors.push(`${page.url()} page error: ${error.message}`));
    page.on('response', response => { if (response.status() >= 400 && !awaitingApi(response) && !refusedFabricatedId(response)) errors.push(`${page.url()} ${response.request().method()} ${response.url()} ${response.status()}`); });
    return errors;
}

test('a devLocal account signs in, opens every route and signs out', async ({ page }) => {
    const paths = [...everyPath(), ...deepLinks];
    test.setTimeout(60_000 + paths.length * 6000);
    const account = credentials();
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/login');
    await page.getByLabel('Email Address').fill(account.email);
    await page.locator('#password').locator('..').click();
    await page.keyboard.type(account.password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL(/\/home$/);
    await expect(page.getByTestId('side-nav').getByRole('link')).toHaveText([/Home/, /Units/, /Application/]);
    const devtools = await page.context().newCDPSession(page);
    for (const path of paths) {
        await page.goto(path);
        await expect(page.locator('#main'), path).toBeVisible({ timeout: 15_000 });
        await page.waitForLoadState('networkidle', { timeout: 15_000 });
        await expect(page.getByTestId('side-nav'), path).toBeVisible();
        await devtools.send('HeapProfiler.collectGarbage');
    }
    expect(errors).toEqual([]);
    await page.getByRole('button', { name: 'Profile menu' }).click();
    await page.getByRole('menuitem', { name: /Sign out/ }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByTestId('side-nav').getByRole('link')).toHaveText([/Home/, /About/, /Application/]);
});
