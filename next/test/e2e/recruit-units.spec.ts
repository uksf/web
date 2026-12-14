import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { awaitingApi } from './awaiting-api';

type Credentials = { email: string; password: string };

function credentials(): Credentials {
    const file = process.env.E2E_ACCOUNT_FILE;
    if (!file) throw new Error('Set E2E_ACCOUNT_FILE to the recruiter account seeded by test/e2e/recruit-units-data.cs');
    return JSON.parse(readFileSync(file, 'utf8')) as Credentials;
}

function watch(page: Page) {
    const errors: string[] = [];
    const calls: string[] = [];
    page.on('pageerror', error => errors.push(`page error: ${error.message}`));
    page.on('console', message => { if (message.type() === 'error' && !message.text().includes('Failed to load resource')) errors.push(`console: ${message.text()}`); });
    page.on('response', response => {
        const path = new URL(response.url()).pathname;
        calls.push(`${response.request().method()} ${path} ${response.status()}`);
        if (response.status() >= 400 && !awaitingApi(response) && !/onlineUserDetails$/.test(path)) errors.push(`${response.request().method()} ${path} ${response.status()}`);
    });
    return { errors, calls };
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

test('a devLocal recruiter reviews, chats on and rejects then reactivates their applicant', async ({ page }) => {
    test.setTimeout(180_000);
    const seen = watch(page);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await signIn(page);
    await page.goto('/recruitment');
    const yours = page.getByTestId('applicant-card').filter({ hasText: 'Verify Applicant' });
    await expect(yours).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('.rch').first()).toContainText('Yours');
    await expect(page.getByTestId('history').locator('a.rcr').first()).toBeVisible();
    await expect(page.getByTestId('history-range')).toContainText(' of ');
    await page.getByRole('textbox', { name: 'Search history' }).fill('zzzz-no-such-applicant');
    await expect(page.getByTestId('history-range')).toHaveText('0 – 0 of 0');
    await expect(page.getByText('You are not taking applications')).toBeVisible();
    await expect(page.getByTestId('statistics')).toContainText('Viewed the info page');

    await yours.getByRole('link', { name: 'Verify Applicant' }).click();
    await expect(page).toHaveURL(/\/recruitment\/[0-9a-f]{24}$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Verify ApplicantWaiting');
    await expect(page.getByTestId('candidate')).toContainText('Found us throughReddit');
    await expect(page.getByTestId('comments')).toContainText('No messages yet');

    const message = `E2E recruit-units ${Date.now()}`;
    await page.getByRole('textbox', { name: 'Message' }).fill(message);
    await page.getByRole('button', { name: 'Send' }).click();
    const posted = page.getByTestId('comments').locator('.m').filter({ hasText: message });
    await expect(posted).toBeVisible();
    await posted.getByRole('button', { name: 'Delete message' }).click();
    await expect(posted).toHaveCount(0);

    await page.getByRole('button', { name: 'Reject' }).click();
    await page.getByRole('dialog', { name: 'Reject Verify Applicant?' }).getByRole('button', { name: 'Reject application' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Verify ApplicantRejected');
    await page.getByRole('button', { name: 'Reactivate' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Verify ApplicantWaiting');
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Verify ApplicantWaiting');

    for (const call of ['PUT /commentthread/', 'POST /recruitment/applications/']) expect(seen.calls.some(item => item.startsWith(call) && item.endsWith(' 200'))).toBe(true);
    expect(seen.errors).toEqual([]);
});

test('a devLocal member opens each ORBAT and a unit from the chart', async ({ page }) => {
    test.setTimeout(120_000);
    const seen = watch(page);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await signIn(page);
    await page.goto('/units');
    await expect(page).toHaveURL(/\/units\/orbat$/);
    const chart = page.getByRole('region', { name: 'Organisation chart' });
    await expect(chart.locator('.u8n').first()).toBeVisible({ timeout: 20_000 });
    await page.getByRole('link', { name: 'Secondary ORBAT' }).click();
    await expect(chart.locator('.u8n').first()).toBeVisible();
    await page.getByRole('link', { name: 'Auxiliary ORBAT' }).click();
    await expect(chart.locator('.u8n').first()).toBeVisible();
    await page.getByRole('link', { name: 'ORBAT', exact: true }).click();
    await expect(page).toHaveURL(/\/units\/orbat$/);
    await page.waitForLoadState('networkidle');
    const unit = chart.locator('a.u8n').nth(1);
    const name = (await unit.locator('.u8h b').textContent())?.trim() ?? '';
    await unit.click();
    await expect(page).toHaveURL(/\/units\/[0-9a-f]{24}$/);
    await expect(page.getByTestId('unit').getByRole('heading', { level: 1 })).toContainText(name);
    for (const call of ['GET /units/chart/combat 200', 'GET /units/chart/secondary 200', 'GET /units/chart/auxiliary 200']) expect(seen.calls).toContain(call);
    expect(seen.errors).toEqual([]);
});
