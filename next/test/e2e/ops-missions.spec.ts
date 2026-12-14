import { expect, test, type Page, type Response } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { awaitingApi } from './awaiting-api';

type Credentials = { email: string; password: string };

function credentials(variable: string): Credentials {
    const file = process.env[variable];
    if (!file) throw new Error(`Set ${variable} to a JSON file holding a devLocal ops-missions account email and password`);
    return JSON.parse(readFileSync(file, 'utf8')) as Credentials;
}

function watch(page: Page) {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(`page error: ${error.message}`));
    page.on('response', response => { if (response.status() >= 400 && !awaitingApi(response) && !response.url().startsWith('https://aar.') && !ocapSecretMissing(response)) errors.push(`${response.request().method()} ${new URL(response.url()).pathname} ${response.status()}`); });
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

async function typeRich(page: Page, text: string) {
    await page.locator('.ql-editor').first().click();
    await page.keyboard.type(text);
}

const ocapSecretMissing = (response: Response) => response.status() === 503 && new URL(response.url()).pathname === '/ocap/embed-token';

const answered = (page: Page, method: string, path: RegExp) => page.waitForResponse(response => response.request().method() === method && path.test(new URL(response.url()).pathname));

test('a devLocal admin creates, edits and deletes a campaign, operation, mission and intel, and opens missions and AAR', async ({ page }) => {
    test.setTimeout(240_000);
    const errors = watch(page);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await signIn(page, credentials('E2E_ACCOUNT_FILE'));
    const name = `e2e ops-missions ${Date.now()}`;

    await page.goto('/operations/campaigns/new');
    await page.getByLabel('Name').fill(name);
    await typeRich(page, 'Campaign brief from the e2e run.');
    const created = answered(page, 'POST', /^\/campaigns$/);
    await page.getByRole('button', { name: 'Create' }).click();
    expect((await created).status()).toBe(200);
    await expect(page).toHaveURL(/\/operations\/campaigns$/);
    await page.getByRole('link', { name: new RegExp(name) }).click();
    await expect(page).toHaveURL(/\/operations\/campaigns\/[0-9a-f]{24}$/);
    const campaignUrl = new URL(page.url()).pathname;

    await page.goto(`${campaignUrl}/edit`);
    await expect(page.getByLabel('Name')).toHaveValue(name);
    await page.getByLabel('Name').fill(`${name} edited`);
    const edited = answered(page, 'PUT', /^\/campaigns$/);
    await page.getByRole('button', { name: 'Save' }).click();
    expect((await edited).status()).toBe(200);
    await expect(page).toHaveURL(new RegExp(`${campaignUrl}$`));
    await expect(page.getByText(`${name} edited`).first()).toBeVisible();

    await page.goto(`${campaignUrl}/operations/new`);
    await page.getByLabel('Title').fill('E2E Operation');
    await typeRich(page, 'Operation brief.');
    const operationCreated = answered(page, 'POST', /\/operations$/);
    await page.getByRole('button', { name: 'Create' }).click();
    expect((await operationCreated).status()).toBe(200);
    await expect(page).toHaveURL(new RegExp(`${campaignUrl}$`));
    await expect(page.getByText('E2E Operation').first()).toBeVisible();
    await page.getByRole('link', { name: 'Open operation' }).first().click();
    await expect(page).toHaveURL(/\/operations\/[0-9a-f]{24}$/);
    const operationUrl = new URL(page.url()).pathname;

    await page.goto(`${operationUrl}/missions/new`);
    await page.getByLabel('Title').fill('E2E Mission 1');
    const missionCreated = answered(page, 'POST', /\/missions$/);
    await page.getByRole('button', { name: 'Create' }).click();
    expect((await missionCreated).status()).toBe(200);
    await expect(page).toHaveURL(new RegExp(`${operationUrl}$`));
    await page.getByRole('link', { name: /E2E Mission 1/ }).first().click();
    await expect(page).toHaveURL(/\/missions\/[0-9a-f]{24}$/);
    const missionUrl = new URL(page.url()).pathname;

    await page.goto(`${missionUrl}/warno`);
    await typeRich(page, 'WARNO from the e2e run.');
    const warno = answered(page, 'PUT', /\/missions\/[0-9a-f]{24}$/);
    await page.getByRole('button', { name: 'Save' }).click();
    expect((await warno).status()).toBe(200);
    await page.goto(missionUrl);
    await expect(page.getByText('WARNO from the e2e run.')).toBeVisible();

    await page.goto(`${missionUrl}/intel/new`);
    await page.getByLabel('Title').fill('E2E Intel');
    await typeRich(page, 'Intel body.');
    const intelCreated = answered(page, 'POST', /^\/intelpages$/);
    await page.getByRole('button', { name: 'Create' }).click();
    expect((await intelCreated).status()).toBe(200);
    await expect(page).toHaveURL(new RegExp(`${missionUrl}$`));
    await page.getByRole('link', { name: /E2E Intel/ }).first().click();
    await expect(page.locator('.h2x')).toHaveText('E2E Intel');
    await page.locator('a.b2[href$="/edit"]').click();
    await page.getByLabel('Title').fill('E2E Intel edited');
    const intelEdited = answered(page, 'PUT', /^\/intelpages$/);
    await page.getByRole('button', { name: 'Save' }).click();
    expect((await intelEdited).status()).toBe(200);
    await expect(page.locator('.h2x')).toHaveText('E2E Intel edited');
    await page.getByRole('button', { name: 'Delete intel page' }).click();
    const intelDeleted = answered(page, 'DELETE', /^\/intelpages\/[0-9a-f]{24}$/);
    await page.getByRole('dialog').getByRole('button', { name: 'Delete intel page' }).click();
    expect((await intelDeleted).status()).toBe(200);

    await page.goto(missionUrl);
    await page.getByRole('button', { name: 'Delete mission' }).click();
    const missionDeleted = answered(page, 'DELETE', /\/missions\/[0-9a-f]{24}$/);
    await page.getByRole('dialog').getByRole('button', { name: 'Delete mission' }).click();
    expect((await missionDeleted).status()).toBe(200);
    await expect(page).toHaveURL(new RegExp(`${operationUrl}$`));

    await page.goto(`${operationUrl}/edit`);
    await page.getByRole('button', { name: 'Delete operation' }).click();
    const operationDeleted = answered(page, 'DELETE', /\/operations\/[0-9a-f]{24}$/);
    await page.getByRole('dialog').getByRole('button', { name: 'Delete operation' }).click();
    expect((await operationDeleted).status()).toBe(200);

    await page.goto(`${campaignUrl}/edit`);
    await page.getByRole('button', { name: 'Delete campaign' }).click();
    const campaignDeleted = answered(page, 'DELETE', /^\/campaigns\/[0-9a-f]{24}$/);
    await page.getByRole('dialog').getByRole('button', { name: 'Delete campaign' }).click();
    expect((await campaignDeleted).status()).toBe(200);
    await expect(page).toHaveURL(/\/operations\/campaigns$/);
    await expect(page.getByText(name)).toHaveCount(0);

    const files = answered(page, 'GET', /^\/missions$/);
    await page.goto('/operations/missions');
    expect((await files).status()).toBe(200);
    await expect(page.locator('.mtb')).toBeVisible();
    await page.getByRole('radio', { name: /Archived/ }).click();
    await expect(page).toHaveURL(/view=archived/);

    await page.route('https://aar.uk-sf.co.uk/**', route => route.fulfill({ contentType: 'text/html', body: '<body>replay</body>' }));
    const token = answered(page, 'GET', /^\/ocap\/embed-token$/);
    await page.goto('/operations/aar?session=e2e');
    const tokenResponse = await token;
    if (tokenResponse.status() === 503) expect(await tokenResponse.json()).toMatchObject({ error: 'OCAP_JWT_SECRET is not configured' });
    else expect(tokenResponse.status()).toBe(200);
    await expect(page.locator('iframe.aar')).toHaveAttribute('src', /session=e2e/);
    expect(errors).toEqual([]);
});

test('a devLocal member reads campaigns without edit actions and cannot open mission files', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = watch(page);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await signIn(page, credentials('E2E_MEMBER_ACCOUNT_FILE'));
    const list = answered(page, 'GET', /^\/campaigns$/);
    await page.goto('/operations/campaigns');
    expect((await list).status()).toBe(200);
    await expect(page.locator('#ops-root')).toBeVisible();
    await expect(page.getByRole('link', { name: 'New campaign' })).toHaveCount(0);
    await expect(page.getByRole('navigation', { name: 'Operations' }).getByRole('link')).toHaveText(['Campaigns', 'AAR']);
    await page.goto('/operations/missions');
    await expect(page).toHaveURL(/\/operations\/aar$/);
    expect(errors).toEqual([]);
});
