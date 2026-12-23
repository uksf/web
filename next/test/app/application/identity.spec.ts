import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl, token } from '../mock-api';
import { account, apiError, called, openApplication } from './fixtures';

async function toIdentity(page: Page) {
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByRole('heading', { name: 'Identity' })).toBeVisible();
}

async function fillIdentity(page: Page, email = 'tom.mercer+uksf@example.com') {
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('First name').fill('tom');
    await page.getByLabel('Last name').fill('mercer');
    await page.getByLabel('Day').fill('14');
    await page.getByLabel('Month').fill('3');
    await page.getByLabel('Year').fill('1998');
    await page.getByRole('combobox', { name: 'Nation of Residence' }).click();
    await page.getByRole('option', { name: 'United Kingdom' }).click();
}

test('a guest reads the information and creates an account with a password', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(window, 'PublicKeyCredential', { value: undefined, configurable: true }));
    let created = false;
    const { state, calls } = await openApplication(page, null, [
        http.post(`${apiUrl}/accounts/create`, () => {
            created = true;
            state.signedIn = true;
            state.account = account('unconfirmed');
            return HttpResponse.json({ token: token('applicant') });
        })
    ]);
    await expect(page.getByRole('heading', { name: 'Information' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Sign in' }).last()).toHaveAttribute('href', '/login');
    await toIdentity(page);
    expect(calls.filter(call => call.path === '/application/analytics/event').map(call => (call.body as { event: string }).event)).toEqual(expect.arrayContaining(['info_page_view', 'info_page_next', 'info_page_duration']));

    const next = page.getByRole('button', { name: 'Next' });
    await expect(next).toBeDisabled();
    await fillIdentity(page);
    await expect(page.getByText('Cdt.Mercer.T')).toBeVisible();
    await page.getByLabel('Password (min 12 chars)').fill('short');
    await page.getByLabel('Confirm Password').fill('different');
    await expect(page.getByText('Password must be 12 characters or more')).toBeVisible();
    await expect(page.getByText('Passwords must match')).toBeVisible();
    await page.getByLabel('Password (min 12 chars)').fill('a-long-password');
    await page.getByLabel('Confirm Password').fill('a-long-password');
    await expect(next).toBeEnabled();
    await expect.poll(() => called(calls, 'GET', '/accounts/exists?check=tom.mercer%2Buksf%40example.com').length).toBeGreaterThan(0);
    await next.click();

    await expect(page.getByRole('heading', { name: 'Email Confirmation' })).toBeVisible();
    expect(created).toBe(true);
    expect(called(calls, 'POST', '/accounts/create')[0].body).toEqual({ email: 'tom.mercer+uksf@example.com', firstName: 'tom', lastName: 'mercer', dobYear: '1998', dobMonth: '3', dobDay: '14', nation: 'GBR', password: 'a-long-password' });
    expect(await page.evaluate(() => window.localStorage.getItem('access_token'))).toBeTruthy();
});

test('guest information offers secure Discord help and sign in', async ({ page }) => {
    await openApplication(page, null);
    await expect(page.getByTestId('application').getByRole('link', { name: 'Sign in', includeHidden: true })).toHaveAttribute('href', '/login');
    const links = page.getByRole('link', { name: 'Discord', exact: true });
    await expect(links).toHaveCount(3);
    for (const link of await links.all()) await expect(link).toHaveAttribute('href', 'https://discord.uk-sf.co.uk');
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByRole('heading', { name: 'Identity' })).toBeVisible();
});

test('country catalogue failure offers a retry', async ({ page }) => {
    let requests = 0;
    await page.route('**/countries.json', async route => {
        requests++;
        if (requests === 1) await route.fulfill({ status: 503, body: 'Unavailable' });
        else await route.continue();
    });
    await openApplication(page, null);
    await toIdentity(page);
    await expect(page.getByRole('alert')).toContainText('Countries could not be loaded');
    await page.getByRole('button', { name: 'Retry countries' }).click();
    await page.getByRole('combobox', { name: 'Nation of Residence' }).click();
    await expect(page.getByRole('option', { name: 'United Kingdom' })).toBeVisible();
    expect(requests).toBe(2);
});

test('identity shows the date of birth and email rules and the API error', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(window, 'PublicKeyCredential', { value: undefined, configurable: true }));
    await openApplication(page, null, [http.post(`${apiUrl}/accounts/create`, () => apiError('An account with that email already exists'))]);
    await toIdentity(page);
    await fillIdentity(page, 'taken@example.com');
    await expect(page.getByText('That email has already been taken')).toBeVisible();
    await page.getByLabel('Day').fill('31');
    await page.getByLabel('Month').fill('4');
    await expect(page.getByText("Invalid date: There aren't that many days in that month")).toBeVisible();
    await page.getByLabel('Day').fill('29');
    await page.getByLabel('Month').fill('2');
    await page.getByLabel('Year').fill('1999');
    await expect(page.getByText("Invalid date: February only has a 29th day if it's a leap year")).toBeVisible();
    await page.getByLabel('Year').fill('1800');
    await expect(page.getByText('The undead are not welcome here')).toBeVisible();
    await page.getByLabel('Year').fill('2000');
    await page.getByLabel('Email').fill('free@example.com');
    await page.getByLabel('Password (min 12 chars)').fill('a-long-password');
    await page.getByLabel('Confirm Password').fill('a-long-password');
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByRole('dialog')).toContainText('An account with that email already exists');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('button', { name: 'Previous' }).click();
    await expect(page.getByRole('heading', { name: 'Information' })).toBeVisible();
});

test('a guest creates an account with a passkey', async ({ page }) => {
    await page.addInitScript(() => {
        const bytes = (text: string) => new TextEncoder().encode(text).buffer;
        Object.defineProperty(window, 'PublicKeyCredential', { value: class {}, configurable: true });
        Object.defineProperty(navigator, 'credentials', { configurable: true, value: {
            create: async () => ({ id: 'new-1', rawId: bytes('new-1'), type: 'public-key', response: { clientDataJSON: bytes('c'), attestationObject: bytes('o'), getTransports: () => ['internal'] }, getClientExtensionResults: () => ({}) }),
            get: () => new Promise(() => undefined)
        } });
    });
    const { state, calls } = await openApplication(page, null, [
        http.post(`${apiUrl}/accounts/create/passkey/options`, () => HttpResponse.json({ flowId: 'flow-9', options: { challenge: 'Y2hhbGxlbmdl', user: { id: 'dXNlcg', name: 'tom', displayName: 'Tom Mercer' }, rp: { name: 'UKSF' }, pubKeyCredParams: [] } })),
        http.post(`${apiUrl}/accounts/create`, () => { state.signedIn = true; state.account = account('unconfirmed'); return HttpResponse.json({ token: token('applicant') }); })
    ]);
    await toIdentity(page);
    await expect(page.getByText('You will sign in with a passkey')).toBeVisible();
    await page.getByRole('button', { name: 'Use a password instead' }).click();
    await expect(page.getByLabel('Password (min 12 chars)')).toBeVisible();
    await page.getByRole('button', { name: 'Use a passkey instead' }).click();
    await fillIdentity(page);
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByRole('heading', { name: 'Email Confirmation' })).toBeVisible();
    expect(called(calls, 'POST', '/accounts/create/passkey/options')[0].body).toEqual({ email: 'tom.mercer+uksf@example.com', firstName: 'tom', lastName: 'mercer' });
    expect(called(calls, 'POST', '/accounts/create')[0].body).toMatchObject({ email: 'tom.mercer+uksf@example.com', nation: 'GBR', passkey: { flowId: 'flow-9', credential: { id: 'new-1', response: { transports: ['internal'] } } } });
});

test('a browser whose scrollTo returns a promise still advances to Identity', async ({ page }) => {
    await page.addInitScript(() => { window.scrollTo = (() => Promise.resolve()) as unknown as typeof window.scrollTo; });
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await openApplication(page, null);
    await toIdentity(page);
    expect(errors).toEqual([]);
});

test('date of birth rejects a later date in the current year but accepts today and leap day', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-01-15T12:00:00Z'));
    await openApplication(page, null);
    await toIdentity(page);
    await page.getByLabel('Day').fill('16');
    await page.getByLabel('Month').fill('1');
    await page.getByLabel('Year').fill('2026');
    await expect(page.getByText('Surely a time traveller has better things to do?')).toBeVisible();
    await page.getByLabel('Day').fill('15');
    await expect(page.getByText('Surely a time traveller has better things to do?')).toHaveCount(0);
    await page.getByLabel('Day').fill('29');
    await page.getByLabel('Month').fill('2');
    await page.getByLabel('Year').fill('2024');
    await expect(page.getByText(/Invalid date|time traveller/)).toHaveCount(0);
});

test('a password signup whose account load fails stores nothing and shows the recovery message', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(window, 'PublicKeyCredential', { value: undefined, configurable: true }));
    await openApplication(page, null, [
        http.post(`${apiUrl}/accounts/create`, () => HttpResponse.json({ token: 'issued-token' })),
        http.get(`${apiUrl}/auth/refresh`, () => HttpResponse.json({ token: 'issued-token' })),
        http.get(`${apiUrl}/accounts`, () => HttpResponse.json({ error: 'no', statusCode: 500 }, { status: 500 }))
    ]);
    await toIdentity(page);
    await fillIdentity(page);
    await page.getByLabel('Password (min 12 chars)').fill('a-long-password');
    await page.getByLabel('Confirm Password').fill('a-long-password');
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByRole('dialog')).toContainText('Your account was created, but sign-in did not finish. Sign in with the same email.');
    await expect(page.getByRole('button', { name: 'Next' })).toBeEnabled();
    expect(await page.evaluate(() => [window.localStorage.getItem('access_token'), window.sessionStorage.getItem('access_token')])).toEqual([null, null]);
});

test('Next opens the following step at the top, without the empty name preview or the sign-in line', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 600 });
    await openApplication(page, null);
    await expect(page.getByText('Already started an application?')).toBeVisible();
    await expect(page.getByText('Application to join UKSF')).toHaveCount(0);
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByRole('heading', { name: 'Identity' })).toBeInViewport();
    expect(await page.locator('#main').evaluate(main => main.scrollTop)).toBe(0);
    await expect(page.getByText('Already started an application?')).toHaveCount(0);
    await expect(page.getByText(/Your name will be displayed as/)).toBeHidden();
    await page.getByLabel('First name').fill('Tom');
    await expect(page.getByText(/Your name will be displayed as/)).toBeHidden();
    await page.getByLabel('Last name').fill('Mercer');
    await expect(page.getByText('Cdt.Mercer.T')).toBeVisible();
});
