import { expect, test } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl } from '../mock-api';
import { expectSteamStartAcceptsBindingCookie, recordFetches } from '../fetch-credentials';
import { applicant, called, futureLoas, mockProfile } from './profile-mock';

test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-04T12:00:00Z'));
    await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('own profile shows posting, rank progression, own leave with reasons and sign-in', async ({ page }) => {
    await mockProfile(page);
    await page.goto('/profile');
    const profile = page.getByTestId('profile');
    await expect(profile.getByRole('heading', { level: 1 })).toHaveText('James Hartley');
    await expect(profile.locator('.rk b')).toHaveText(['Flight Lieutenant', 'Squadron Leader']);
    const leave = profile.getByRole('region', { name: 'Leave' });
    await expect(leave).toContainText('Holiday');
    await expect(leave).not.toContainText('Family visit');
    await expect(profile.getByRole('region', { name: 'Sign-in' })).toContainText('MacBook Pro');
    await expect(profile.getByRole('checkbox', { name: 'Taking applications' })).toHaveCount(0);
});

test('a plain member viewing another member sees no personal details, settings or leave reasons', async ({ page }) => {
    await mockProfile(page, { futureLoas: [...futureLoas] });
    await page.goto('/profile/member-2');
    const profile = page.getByTestId('profile');
    await expect(profile.getByRole('heading', { level: 1 })).toHaveText('Sam Whitlock');
    await expect(profile).not.toContainText('sam.whitlock@example.com');
    await expect(profile.getByRole('region', { name: 'Settings' })).toHaveCount(0);
    await expect(profile.getByRole('region', { name: 'Sign-in' })).toHaveCount(0);
    const leave = profile.getByRole('region', { name: 'Leave' });
    await expect(leave).toContainText('20 Dec to 28 Dec 2026');
    await expect(leave).not.toContainText('Family visit');
    await expect(leave).not.toContainText('Exams');
});

test('an admin viewing another member sees details, leave reasons and can change their settings', async ({ page }) => {
    const { calls } = await mockProfile(page, { role: 'admin' });
    await page.goto('/profile/member-2');
    const profile = page.getByTestId('profile');
    await expect(profile).toContainText('sam.whitlock@example.com');
    await expect(profile.getByRole('region', { name: 'Leave' })).toContainText('Family visit');
    await expect(profile.getByRole('link', { name: 'View application in Recruitment' })).toHaveAttribute('href', '/recruitment/member-2');
    await profile.getByRole('checkbox', { name: 'Taking applications' }).click();
    await expect.poll(() => called(calls, 'PUT', '/accounts/member-2/updatesetting').map(call => call.body)).toEqual([{ notificationsEmail: true, notificationsTeamspeak: false, sr1Enabled: true }]);
});

test('a discharged profile shows the discharge band; the public view hides the application link', async ({ page }) => {
    await mockProfile(page);
    await page.goto('/profile/member-3');
    const band = page.getByTestId('profile-band');
    await expect(band).toContainText('Discharged');
    await expect(page.getByRole('link', { name: /View application/ })).toHaveCount(0);
});

test('a missing profile shows the not-found state', async ({ page }) => {
    await mockProfile(page);
    await page.goto('/profile/nobody');
    await expect(page.getByText('This profile does not exist')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Back to your profile' })).toHaveAttribute('href', '/profile');
});

test('changing name sends the new name and refreshes the profile', async ({ page }) => {
    const { calls } = await mockProfile(page);
    await page.goto('/profile');
    await page.getByRole('button', { name: 'Change name' }).click();
    const dialog = page.getByRole('dialog', { name: 'Change name' });
    await dialog.getByLabel('Last name').fill('Harley');
    await expect(dialog).toContainText('SqnLdr.Harley.J');
    await dialog.getByRole('button', { name: 'Change name' }).click();
    await expect(dialog).toHaveCount(0);
    expect(called(calls, 'PUT', '/accounts/name').map(call => call.body)).toEqual([{ firstName: 'James', lastName: 'Harley' }]);
    await expect(page.getByTestId('profile').getByRole('heading', { level: 1 })).toHaveText('James Harley');
});

test('connecting TeamSpeak requests a code for the chosen client and submits it', async ({ page }) => {
    const { calls } = await mockProfile(page);
    await page.goto('/profile');
    await page.getByRole('button', { name: 'Reconnect TeamSpeak' }).click();
    await page.getByText('Select your TeamSpeak name').click();
    await page.getByRole('option', { name: 'Hartley laptop' }).click();
    await page.getByRole('button', { name: 'Request Code' }).click();
    await page.getByLabel('Enter confirmation code').fill('abcdefghijklmnopqrstuvwx');
    await expect(page.getByRole('heading', { name: 'TeamSpeak connected' })).toBeVisible();
    expect(called(calls, 'GET', '/teamspeak/12')).toHaveLength(1);
    expect(called(calls, 'POST', '/accounts/member-1/teamspeak/12').map(call => call.body)).toEqual([{ code: 'abcdefghijklmnopqrstuvwx' }]);
});

test('a failed TeamSpeak code shows the failure state', async ({ page }) => {
    await mockProfile(page, { extra: [http.post(`${apiUrl}/accounts/:id/teamspeak/:ts`, () => HttpResponse.json({ error: 'The code was wrong or has expired', statusCode: 400 }, { status: 400 }))] });
    await page.goto('/profile');
    await page.getByRole('button', { name: 'Reconnect TeamSpeak' }).click();
    await page.getByText('Select your TeamSpeak name').click();
    await page.getByRole('option', { name: 'Hartley laptop' }).click();
    await page.getByRole('button', { name: 'Request Code' }).click();
    await page.getByLabel('Enter confirmation code').fill('abcdefghijklmnopqrstuvwx');
    await expect(page.getByRole('heading', { name: 'TeamSpeak did not connect' })).toBeVisible();
});

test('a password manager passkey shows a shield, and a passkey with its own name shows a key', async ({ page }) => {
    await mockProfile(page);
    await page.goto('/profile');
    const icon = (name: string) => page.locator('.kr').filter({ hasText: name }).locator('.ki .mi');
    await expect(icon('Bitwarden')).toHaveText('shield');
    await expect(icon('MacBook Pro')).toHaveText('key');
});

test('removing a passkey deletes it and drops it from the list', async ({ page }) => {
    const { calls } = await mockProfile(page);
    await page.goto('/profile');
    await page.getByRole('button', { name: 'Bitwarden options' }).click();
    await page.getByRole('menuitem', { name: 'Remove passkey' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Remove passkey' }).click();
    await expect(page.getByRole('region', { name: 'Sign-in' })).not.toContainText('Bitwarden');
    expect(called(calls, 'DELETE', '/passkeys/pk2')).toHaveLength(1);
});

test('Connect Steam posts this origin and follows the returned challenge URL', async ({ page }) => {
    await recordFetches(page);
    await mockProfile(page);
    await page.goto('/profile');
    await page.getByRole('button', { name: 'Reconnect Steam' }).click();
    await expect(page.getByRole('dialog')).toContainText('steamcommunity.com');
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
    await page.getByRole('button', { name: 'Continue to Steam' }).click();
    await expect.poll(() => startBody).toEqual({ returnOrigin: origin, application: false });
    await expectSteamStartAcceptsBindingCookie(page, apiUrl);
    await expect(page).toHaveURL(`${apiUrl}/steamconnection/challenge/token-1`);
});

test('a failed Steam start stays on the profile and shows why', async ({ page }) => {
    await mockProfile(page);
    await page.goto('/profile');
    await page.getByRole('button', { name: 'Reconnect Steam' }).click();
    const origin = new URL(page.url()).origin;
    await page.route(`${apiUrl}/steamconnection/start`, route => route.fulfill({
        status: 400,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': origin, 'access-control-allow-credentials': 'true' },
        body: JSON.stringify({ error: 'Return origin is not allowed', statusCode: 400, detailCode: 0, validation: { reports: [] } })
    }));
    await page.getByRole('button', { name: 'Continue to Steam' }).click();
    await expect(page.getByRole('dialog')).toContainText('Return origin is not allowed');
    await expect(page).toHaveURL(/\/profile$/);
});

test('Connect Discord still leaves for the discord connection URL', async ({ page }) => {
    await mockProfile(page);
    await page.goto('/profile');
    await page.getByRole('button', { name: 'Reconnect Discord' }).click();
    await page.route(`${apiUrl}/discordconnection**`, route => route.fulfill({ status: 200, contentType: 'text/html', body: 'discord' }));
    await page.getByRole('button', { name: 'Continue to Discord' }).click();
    await expect(page).toHaveURL(`${apiUrl}/discordconnection`);
});

test('the Steam deep link submits the code and returns to /profile', async ({ page }) => {
    const { calls } = await mockProfile(page);
    await page.goto('/profile?steamid=76561198000000009&validation=abc');
    await expect(page).toHaveURL(/\/profile$/);
    await expect(page.getByText('Steam connected')).toBeVisible();
    expect(called(calls, 'POST', '/steamcode/76561198000000009').map(call => call.body)).toEqual([{ code: 'abc' }]);
});

test('an applicant profile shows connections and sign-in without service cards', async ({ page }) => {
    await mockProfile(page, { role: 'applicant', self: applicant });
    await page.goto('/profile');
    const profile = page.getByTestId('profile');
    await expect(profile.getByRole('region', { name: 'Connections' })).toBeVisible();
    await expect(profile.getByRole('region', { name: 'Service history' })).toHaveCount(0);
    await expect(profile.getByRole('link', { name: 'View application' })).toHaveAttribute('href', '/application');
});

test('the service history shows every event without its own scroll area', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 600 });
    await mockProfile(page);
    await page.goto('/profile');
    const history = page.locator('.tlh');
    await expect(history.locator('.ev')).toHaveCount(8);
    expect(await history.evaluate(list => ({ hidden: list.scrollHeight - list.clientHeight, overflow: getComputedStyle(list).overflowY }))).toEqual({ hidden: 0, overflow: 'visible' });
});

test('the padlock lines up with the text beside it', async ({ page }) => {
    await mockProfile(page, { extra: [http.get(`${apiUrl}/accounts/:id/deployments`, () => HttpResponse.json({ operations: 5, fieldHours: 12, lastDeployed: null, mostPlayedMap: null, attendance: [], inField: { accuracyPercent: 20, onFootMetres: 9000, flownMetres: null, timesWounded: 0, timesUnconscious: 0, explosivesPlaced: 0 } }))] });
    await page.goto('/profile');
    const middle = (selector: string) => page.locator(selector).evaluate(item => { const box = item.getBoundingClientRect(); return box.top + box.height / 2; });
    await expect(page.locator('.sbh .lk')).toBeVisible();
    expect(Math.abs(await middle('.sbh .lk') - await middle('.sbh:has(.lk) em'))).toBeLessThanOrEqual(1);
});
