import { expect, test, type Page } from '@playwright/test';

import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const email = 'e2e.application.applicant@uksf-verify.invalid';
const visitorId = 'e2e-application-applicant';
const steamId = '76561190000000001';
const settings = process.env.E2E_API_SETTINGS;
const emailDir = process.env.E2E_EMAIL_DIR;
const credentialsFile = process.env.E2E_APPLICANT_FILE ?? join(process.env.USERPROFILE ?? process.env.HOME ?? '.', '.local/state/uksf-rebuild/e2e/application-applicant.json');
const dbScript = join(dirname(fileURLToPath(import.meta.url)), 'application-db.cs');

function db(command: 'seed-teamspeak' | 'seed-steam' | 'seed-discord' | 'cleanup'): string {
    return execFileSync('dotnet', ['run', '--disable-build-servers', dbScript, '--', settings!, command], { encoding: 'utf8', timeout: 180_000 });
}

function mailSince(since: number, subject: RegExp): string {
    const files = readdirSync(emailDir!).map(name => join(emailDir!, name)).filter(file => statSync(file).mtimeMs >= since);
    for (const file of files.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)) {
        const raw = readFileSync(file, 'utf8');
        const [headers, body] = raw.split(/\r?\n\r?\n/, 2).length === 2 ? [raw.slice(0, raw.search(/\r?\n\r?\n/)), raw.slice(raw.search(/\r?\n\r?\n/))] : [raw, ''];
        if (!headers.includes(`To: ${email}`) || !subject.test(headers)) continue;
        return Buffer.from(body.replace(/\s+/g, ''), 'base64').toString('utf8');
    }
    return '';
}

async function mailCode(since: number, subject: RegExp): Promise<string> {
    let code = '';
    await expect.poll(() => { code = mailSince(since, subject).match(/([0-9a-f]{24})/)?.[1] ?? ''; return code; }, { timeout: 30_000 }).not.toBe('');
    return code;
}

async function expectUnverifiedSteamReturnRejected(page: Page) {
    const apiUrl = process.env.E2E_API_URL!;
    const returnOrigin = new URL(page.url()).origin;
    let challengeUrl = '';
    let steamLocation = '';
    const started = page.waitForRequest(request => request.method() === 'POST' && request.url() === `${apiUrl}/steamconnection/start`);
    await page.route(`${apiUrl}/steamconnection/challenge/**`, async route => {
        challengeUrl = route.request().url();
        const response = await route.fetch({ maxRedirects: 0 });
        steamLocation = response.headers()['location'] ?? '';
        await route.fulfill({ status: 200, contentType: 'text/html', body: 'steam' });
    });
    const challenge = page.waitForRequest(`${apiUrl}/steamconnection/challenge/**`);
    await page.getByRole('button', { name: 'Connect Steam' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();
    const start = await started;
    const request = await challenge;
    const token = new URL(request.url()).pathname.split('/').pop();
    const cookies = (await request.headerValue('cookie'))?.split('; ') ?? [];
    expect(cookies.some(cookie => cookie.startsWith(`steam-browser-${token}=`)), 'browser sent the transaction cookie to the challenge').toBe(true);
    expect(start.postDataJSON(), 'steam start body').toEqual({ returnOrigin, application: true });
    expect(start.headers()['authorization']?.startsWith('Bearer '), 'steam start must send the signed-in bearer').toBe(true);
    await expect.poll(() => steamLocation).toMatch(/^https:\/\/steamcommunity\.com\/openid\/login/);
    const transaction = new URL(challengeUrl).pathname.split('/').filter(Boolean).pop();
    expect(transaction, 'challenge token from the real start').toBeTruthy();
    await page.goto(`${apiUrl}/steamconnection/success/application/${transaction}?id=${steamId}`);
    await expect(page).toHaveURL(/^http:\/\/localhost:\d+\/application$/);
    expect(new URL(page.url()).origin).toBe(new URL(test.info().project.use.baseURL!).origin);
    await expect(page.getByRole('dialog')).toContainText('Steam failed to connect');
    await page.getByRole('button', { name: 'Close' }).click();
}

async function typePassword(page: Page, id: string, value: string) {
    await page.locator(`#${id}`).locator('..').click();
    await page.keyboard.type(value);
}

test.describe.configure({ mode: 'serial' });
test.skip(!settings || !emailDir || !process.env.E2E_API_URL, 'Set E2E_API_URL, E2E_API_SETTINGS and E2E_EMAIL_DIR to the local API, its settings file and its verify-mode email folder');
test.beforeAll(() => { db('cleanup'); });
test.afterAll(() => { db('cleanup'); });

test('an applicant signs up, confirms the email, applies, chats, edits and resets the password', async ({ page, browser }) => {
    test.setTimeout(240_000);
    const password = `E2e-${randomBytes(9).toString('hex')}`;
    mkdirSync(dirname(credentialsFile), { recursive: true });
    writeFileSync(credentialsFile, JSON.stringify({ email, password }), { mode: 0o600 });
    await page.addInitScript(id => {
        window.localStorage.setItem('uksf_visitor_id', id);
        Object.defineProperty(window, 'PublicKeyCredential', { value: undefined, configurable: true });
    }, visitorId);
    await page.setViewportSize({ width: 1280, height: 900 });

    await page.goto('/application');
    await expect(page.getByRole('heading', { name: 'Information' })).toBeVisible();
    await page.getByRole('button', { name: 'Next' }).click();
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password (min 12 chars)').fill(password);
    await page.getByLabel('Confirm Password').fill(password);
    await page.getByLabel('First name').fill('Eetoo');
    await page.getByLabel('Last name').fill('Applicant');
    await page.getByLabel('Day').fill('14');
    await page.getByLabel('Month').fill('3');
    await page.getByLabel('Year').fill('1998');
    await page.getByRole('combobox', { name: 'Nation of Residence' }).click();
    await page.getByRole('option', { name: 'United Kingdom' }).click();
    await expect(page.getByText('Cdt.Applicant.E')).toBeVisible();
    const created = Date.now() - 2_000;
    await page.getByRole('button', { name: 'Next' }).click();

    await expect(page.getByRole('heading', { name: 'Email Confirmation' })).toBeVisible();
    await expect(page.getByText(email)).toBeVisible();
    await page.getByLabel('Enter confirmation code').fill(await mailCode(created, /Subject: UKSF Account Confirmation/));
    await expect(page.getByRole('heading', { name: 'Connect TeamSpeak' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Request Code' })).toBeDisabled();

    db('seed-teamspeak');
    await page.reload();
    await expect(page.getByRole('button', { name: 'Connect Steam' }), 'Run the API with UKSF_FEATURE_OFF=USE_MEMORY_DATA_CACHE so it reads the seeded TeamSpeak identity').toBeVisible();
    await expectUnverifiedSteamReturnRejected(page);
    await page.reload();
    await expect(page.getByRole('button', { name: 'Connect Steam' })).toBeVisible();
    db('seed-steam');
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Connect Discord' })).toBeVisible();
    db('seed-discord');
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Details' })).toBeVisible();
    await page.getByLabel('How much experience do you have playing Arma?').fill('E2E: about 500 hours of co-op.');
    await page.getByLabel('Other units - have you ever been in an Arma unit? Which?').fill('None');
    await page.getByLabel('Personal background - tell us a little about yourself').fill('E2E applicant created by the working-site test.');
    await page.getByRole('checkbox', { name: 'Medic' }).click();
    await page.getByRole('combobox', { name: 'Where did you hear about UKSF?' }).click();
    await page.getByRole('option', { name: 'Reddit' }).click();
    await page.getByRole('button', { name: 'Submit' }).click();

    await expect(page.getByRole('heading', { name: 'Submitted', exact: true })).toBeVisible();
    const chat = page.getByRole('region', { name: 'Application chat' });
    await chat.getByLabel('Message').fill('E2E: hello from the applicant');
    await chat.getByRole('button', { name: 'Send' }).click();
    await expect(chat.getByText('E2E: hello from the applicant')).toBeVisible();
    await page.reload();
    await expect(page.getByRole('region', { name: 'Application chat' }).getByText('E2E: hello from the applicant')).toBeVisible();

    await page.getByRole('button', { name: 'Edit' }).click();
    const form = page.getByRole('form', { name: 'Edit Application' });
    await expect(form.getByLabel('How much experience do you have playing Arma?')).toHaveValue('E2E: about 500 hours of co-op.');
    await form.getByRole('checkbox', { name: 'Officer' }).click();
    await form.getByRole('button', { name: 'Update' }).click();
    await expect(page.getByRole('dialog')).toContainText('Your application was successfully updated');
    await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
    await page.reload();
    await page.getByRole('button', { name: 'Edit' }).click();
    await expect(page.getByRole('form', { name: 'Edit Application' }).getByRole('checkbox', { name: 'Officer' })).toHaveAttribute('aria-checked', 'true');

    await page.getByRole('button', { name: 'Profile menu' }).click();
    await page.getByRole('menuitem', { name: /Sign out/ }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.getByLabel('Email Address').fill(email);
    await typePassword(page, 'password', 'not-the-password');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page.getByRole('alert')).toBeVisible();

    await page.getByRole('button', { name: 'Reset Password' }).click();
    await page.getByLabel('Email').fill(email);
    const requested = Date.now() - 2_000;
    await page.getByRole('button', { name: 'Send reset link' }).click();
    await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
    const resetCode = await mailCode(requested, /Subject: .*[Pp]assword/);
    const newPassword = `E2e-${randomBytes(9).toString('hex')}`;
    await page.goto(`/login?reset=${resetCode}`);
    await page.getByLabel('Email Address').fill(email);
    await typePassword(page, 'password', newPassword);
    await typePassword(page, 'confirm', newPassword);
    await page.getByRole('button', { name: 'Set password and sign in' }).click();
    await expect(page).toHaveURL(/\/home$/);
    writeFileSync(credentialsFile, JSON.stringify({ email, password: newPassword }), { mode: 0o600 });

    await page.goto('/application');
    await expect(page.getByRole('heading', { name: 'Submitted', exact: true })).toBeVisible();
    const guest = await browser.newPage({ baseURL: test.info().project.use.baseURL });
    await guest.goto(`/login?reset=${resetCode}`);
    await guest.getByLabel('Email Address').fill(email);
    await typePassword(guest, 'password', newPassword);
    await typePassword(guest, 'confirm', newPassword);
    await guest.getByRole('button', { name: 'Set password and sign in' }).click();
    await expect(guest.getByRole('dialog')).toContainText('That reset link is not valid');
    await guest.close();
});

