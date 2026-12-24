import { expect, test } from '@playwright/test';
import { http } from 'msw';
import { apiUrl } from '../mock-api';
import { expectSteamStartAcceptsBindingCookie, recordFetches } from '../fetch-credentials';
import { account, apiError, called, ok, openApplication } from './fixtures';

const code = 'abcdefghijklmnopqrstuvwx';

test('the email code confirms the account and moves to TeamSpeak', async ({ page }) => {
    const box: { state?: { account: ReturnType<typeof account> | null } } = {};
    const { state, calls } = await openApplication(page, 'unconfirmed', [
        http.post(`${apiUrl}/accounts/code`, () => { if (box.state) box.state.account = account('teamspeak'); return ok(); }),
        http.post(`${apiUrl}/accounts/resend-email-code`, () => ok())
    ]);
    box.state = state;
    await expect(page.getByRole('heading', { name: 'Email Confirmation' })).toBeVisible();
    await expect(page.getByText('tom.mercer@example.com')).toBeVisible();
    await page.getByRole('button', { name: 'Resend Code' }).click();
    await expect(page.getByRole('dialog')).toContainText('Code sent again');
    await page.getByRole('button', { name: 'Close' }).click();
    await expect(page.getByRole('button', { name: 'Resend Code' })).toBeDisabled();
    expect(called(calls, 'POST', '/accounts/resend-email-code')).toHaveLength(1);
    await page.getByLabel('Enter confirmation code').fill(` ${code} `);
    await expect(page.getByRole('heading', { name: 'Connect TeamSpeak' })).toBeVisible();
    expect(called(calls, 'POST', '/accounts/code')[0].body).toEqual({ email: 'tom.mercer@example.com', code });
    await expect.poll(() => calls.some(call => (call.body as { event?: string } | undefined)?.event === 'email_confirmed')).toBe(true);
});

test('email resend reports failures and becomes available after its cooldown', async ({ page }) => {
    await page.clock.install();
    let attempts = 0;
    await openApplication(page, 'unconfirmed', [http.post(`${apiUrl}/accounts/resend-email-code`, () => {
        attempts++;
        return attempts === 1 ? apiError('Email service unavailable') : ok();
    })]);
    const resend = page.getByRole('button', { name: 'Resend Code' });
    await resend.click();
    await expect(page.getByRole('dialog')).toContainText('Email service unavailable');
    await page.getByRole('button', { name: 'Close' }).click();
    await expect(resend).toBeEnabled();
    await resend.click();
    await expect(page.getByRole('dialog')).toContainText('Code sent again');
    await page.getByRole('button', { name: 'Close' }).click();
    await expect(resend).toBeDisabled();
    await page.clock.fastForward('01:00');
    await expect(resend).toBeEnabled();
    await resend.click();
    await expect.poll(() => attempts).toBe(3);
});

test('a wrong email code shows the API error and clears the field', async ({ page }) => {
    await openApplication(page, 'unconfirmed', [http.post(`${apiUrl}/accounts/code`, () => apiError("The confirmation code was invalid or expired. A new code has been sent to 'tom.mercer@example.com'"))]);
    await page.getByLabel('Enter confirmation code').fill(code);
    await expect(page.getByRole('dialog')).toContainText('The confirmation code was invalid or expired');
    await expect(page.getByLabel('Enter confirmation code')).toHaveValue('');
});

test('TeamSpeak sends a code to the chosen name and connects it', async ({ page }) => {
    const box: { state?: { account: ReturnType<typeof account> | null } } = {};
    const { state, calls, hubs } = await openApplication(page, 'teamspeak', [
        http.get(`${apiUrl}/teamspeak/5`, () => ok()),
        http.post(`${apiUrl}/accounts/applicant-1/teamspeak/5`, () => { if (box.state) box.state.account = account('steam'); return ok(); })
    ]);
    box.state = state;
    const request = page.getByRole('button', { name: 'Request Code' });
    await expect(request).toBeDisabled();
    await expect.poll(() => hubs.connected('teamspeakClients')).toBe(true);
    await expect.poll(() => called(calls, 'GET', '/teamspeak/online').length).toBe(1);
    await page.waitForLoadState('networkidle');
    hubs.send('teamspeakClients', 'ReceiveClients', [{ clientDbId: 5, clientName: 'Tom Mercer' }, { clientDbId: 12, clientName: 'New Arrival' }]);
    await page.getByRole('combobox', { name: 'TeamSpeak name' }).click();
    await expect(page.getByRole('option', { name: 'New Arrival' })).toBeVisible();
    await page.getByRole('option', { name: 'Tom Mercer' }).click();
    await request.click();
    await page.getByLabel('Enter confirmation code').fill(code);
    await expect(page.getByRole('heading', { name: 'Connect Steam' })).toBeVisible();
    expect(called(calls, 'GET', '/teamspeak/5')).toHaveLength(1);
    expect(called(calls, 'POST', '/accounts/applicant-1/teamspeak/5')[0].body).toEqual({ code });
});

test('TeamSpeak code request locks the chosen client until it completes', async ({ page }) => {
    let release = () => {};
    const held = new Promise<void>(resolve => { release = resolve; });
    const { calls, hubs } = await openApplication(page, 'teamspeak', [
        http.get(`${apiUrl}/teamspeak/5`, async () => { await held; return ok(); }),
        http.post(`${apiUrl}/accounts/applicant-1/teamspeak/5`, () => ok())
    ]);
    await page.getByRole('combobox', { name: 'TeamSpeak name' }).click();
    await page.getByRole('option', { name: 'Tom Mercer' }).click();
    await page.getByRole('button', { name: 'Request Code' }).click();
    await expect(page.getByRole('button', { name: 'Request Code' })).toBeDisabled();
    await expect(page.getByRole('combobox', { name: 'TeamSpeak name' })).toHaveCount(0);
    hubs.send('teamspeakClients', 'ReceiveClients', [{ clientDbId: 9, clientName: 'Barry Miller' }]);
    release();
    await page.getByLabel('Enter confirmation code').fill(code);
    await expect.poll(() => called(calls, 'POST', '/accounts/applicant-1/teamspeak/5').length).toBe(1);
    expect(called(calls, 'GET', '/teamspeak/5')).toHaveLength(1);
});

test('a failed TeamSpeak code shows why', async ({ page }) => {
    await openApplication(page, 'teamspeak', [http.get(`${apiUrl}/teamspeak/5`, () => ok()), http.post(`${apiUrl}/accounts/applicant-1/teamspeak/5`, () => apiError('The code was wrong'))]);
    await page.getByRole('combobox', { name: 'TeamSpeak name' }).click();
    await page.getByRole('option', { name: 'Tom Mercer' }).click();
    await page.getByRole('button', { name: 'Request Code' }).click();
    await page.getByLabel('Enter confirmation code').fill(code);
    await expect(page.getByText('TeamSpeak failed to connect')).toBeVisible();
    await expect(page.getByText('The code was wrong')).toBeVisible();
    await page.getByRole('button', { name: 'Close' }).click();
    await expect(page.getByRole('button', { name: 'Request Code' })).toBeVisible();
});

test('Connect Steam asks first, then sends the browser to the API with this origin', async ({ page }) => {
    await recordFetches(page);
    await openApplication(page, 'steam');
    await page.getByRole('button', { name: 'Connect Steam' }).click();
    await expect(page.getByRole('dialog')).toContainText('steamcommunity.com');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('button', { name: 'Connect Steam' }).click();
    await page.mouse.click(5, 5);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('button', { name: 'Connect Steam' }).click();
    const origin = new URL(page.url()).origin;
    let startBody: unknown;
    await page.route(`${apiUrl}/steamconnection/start`, async route => {
        expect(route.request().method()).toBe('POST');
        startBody = route.request().postDataJSON();
        await route.fulfill({
            status: 200,
            contentType: 'application/json',
            headers: { 'access-control-allow-origin': origin, 'access-control-allow-credentials': 'true' },
            body: JSON.stringify({ url: `${apiUrl}/steamconnection/challenge/token-1` })
        });
    });
    await page.route(`${apiUrl}/steamconnection/challenge/token-1`, route => route.fulfill({ status: 200, contentType: 'text/html', body: 'steam' }));
    await page.getByRole('button', { name: /^Continue to (Steam|Discord)$/ }).click();
    await expect.poll(() => startBody).toEqual({ returnOrigin: origin, application: true });
    await expectSteamStartAcceptsBindingCookie(page, apiUrl);
    await expect(page).toHaveURL(`${apiUrl}/steamconnection/challenge/token-1`);
});

test('a failed Steam start stays on the application and shows why', async ({ page }) => {
    await openApplication(page, 'steam');
    await page.getByRole('button', { name: 'Connect Steam' }).click();
    const origin = new URL(page.url()).origin;
    await page.route(`${apiUrl}/steamconnection/start`, route => route.fulfill({
        status: 400,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': origin, 'access-control-allow-credentials': 'true' },
        body: JSON.stringify({ error: 'Return origin is not allowed', statusCode: 400, detailCode: 0, validation: { reports: [] } })
    }));
    await page.getByRole('button', { name: /^Continue to (Steam|Discord)$/ }).click();
    await expect(page.getByRole('dialog')).toContainText('Return origin is not allowed');
    await expect(page).toHaveURL(/\/application$/);
});

test('Connect Discord still leaves for the application discord URL', async ({ page }) => {
    await openApplication(page, 'discord');
    await page.getByRole('button', { name: 'Connect Discord' }).click();
    const origin = new URL(page.url()).origin;
    await page.route(`${apiUrl}/discordconnection/**`, route => route.fulfill({ status: 200, contentType: 'text/html', body: 'discord' }));
    await page.getByRole('button', { name: /^Continue to (Steam|Discord)$/ }).click();
    await expect(page).toHaveURL(`${apiUrl}/discordconnection/application?returnOrigin=${encodeURIComponent(origin)}`);
});

test('returning from Steam validates the code and shows the result', async ({ page }) => {
    const box: { state?: { account: ReturnType<typeof account> | null } } = {};
    const { state, calls } = await openApplication(page, 'steam', [http.post(`${apiUrl}/steamcode/7656`, () => { if (box.state) box.state.account = account('discord'); return ok(); })], '/application?validation=val-1&steamid=7656');
    box.state = state;
    await expect(page.getByRole('dialog')).toContainText('Steam connected');
    await expect(page).toHaveURL(/\/application$/);
    expect(called(calls, 'POST', '/steamcode/7656')[0].body).toEqual({ code: 'val-1' });
    await page.getByRole('button', { name: 'Close' }).click();
    await expect(page.getByRole('heading', { name: 'Connect Discord' })).toBeVisible();
});

test('a Steam failure and a Discord join prompt come from the return parameters', async ({ page }) => {
    await openApplication(page, 'steam', [], '/application?steamid=fail');
    await expect(page.getByRole('dialog')).toContainText('Steam did not connect');
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    const box: { state?: { account: ReturnType<typeof account> | null } } = {};
    const { state, calls } = await openApplication(page, 'discord', [http.post(`${apiUrl}/discordcode/3111`, () => { if (box.state) box.state.account = account('details'); return ok(); })], '/application?discordid=3111&validation=v2&added=false');
    box.state = state;
    await expect(page.getByRole('dialog')).toContainText('Discord is connected, but we could not add you to our server');
    await expect(page.getByRole('button', { name: 'Join Discord' })).toBeVisible();
    expect(called(calls, 'POST', '/discordcode/3111')[0].body).toEqual({ code: 'v2' });
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('heading', { name: 'Details' })).toBeVisible();
});

test('the communications step shows loading while a return is validated', async ({ page }) => {
    let release = () => {};
    const held = new Promise<void>(resolve => { release = resolve; });
    await openApplication(page, 'discord', [http.post(`${apiUrl}/discordcode/3111`, async () => { await held; return ok(); })], '/application?discordid=3111&validation=v2&added=true');
    await expect(page.getByRole('heading', { name: 'Communications' })).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'Checking your TeamSpeak, Discord and Steam links' })).toBeVisible();
    await expect(page.locator('canvas[data-crest]')).toBeVisible();
    release();
    await expect(page.getByRole('dialog')).toContainText('Discord connected');
});

test('details submit the application with the Angular body', async ({ page }) => {
    const box: { state?: { account: ReturnType<typeof account> | null } } = {};
    const { state, calls } = await openApplication(page, 'details', [http.post(`${apiUrl}/accounts/applicant-1/application`, () => { if (box.state) box.state.account = account('submitted'); return ok(); })]);
    box.state = state;
    const submit = page.getByRole('button', { name: 'Submit' });
    await expect(submit).toBeDisabled();
    await page.getByLabel('How much experience do you have playing Arma?').fill('Lots');
    await page.getByLabel('Other units - have you ever been in an Arma unit? Which?').fill('None');
    await page.getByLabel('Personal background - tell us a little about yourself').fill('A tester');
    await page.getByText('Are you or have you ever been a member of the military?').click();
    await page.getByRole('checkbox', { name: 'Medic' }).click();
    await page.getByRole('checkbox', { name: 'NCO' }).click();
    await page.getByRole('combobox', { name: 'Where did you hear about UKSF?' }).click();
    await page.getByRole('option', { name: 'Reddit' }).click();
    await submit.click();
    await expect(page.getByRole('heading', { name: 'Submitted', exact: true })).toBeVisible();
    expect(called(calls, 'POST', '/accounts/applicant-1/application')[0].body).toEqual({ name: '', armaExperience: 'Lots', unitsExperience: 'None', background: 'A tester', militaryExperience: true, reference: 'Reddit', rolePreferences: ['NCO', 'Medic'] });
});

test('a failed submit shows the API error', async ({ page }) => {
    await openApplication(page, 'details', [http.post(`${apiUrl}/accounts/applicant-1/application`, () => apiError('Application already exists'))]);
    await page.getByLabel('How much experience do you have playing Arma?').fill('Lots');
    await page.getByLabel('Other units - have you ever been in an Arma unit? Which?').fill('None');
    await page.getByLabel('Personal background - tell us a little about yourself').fill('A tester');
    await page.getByRole('combobox', { name: 'Where did you hear about UKSF?' }).click();
    await page.getByRole('option', { name: 'Steam' }).click();
    await page.getByRole('button', { name: 'Submit' }).click();
    await expect(page.getByRole('dialog')).toContainText('Application already exists');
    await expect(page.getByRole('heading', { name: 'Details' })).toBeVisible();
});
