import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { fakeWebAuthn, options, refreshed, signedIn } from './fake-webauthn';
import { apiUrl, mockApi, token } from './mock-api';
import { mockProfile, passkeys } from './profile/profile-mock';

const prompts = (page: Page) => page.evaluate(() => (window as unknown as { webauthn: unknown[] }).webauthn);
const passkeySignIn = () => [options(), signedIn(), refreshed(), http.post(`${apiUrl}/auth/passkey`, () => HttpResponse.json({ token: token('member') }))];

test('following Sign in offers a saved passkey straight away', async ({ page }) => {
    await fakeWebAuthn(page, { conditional: false, immediate: true, createCapability: false });
    await mockApi(page, { role: 'guest', extra: passkeySignIn() });
    await page.goto('/home');
    await page.getByTestId('header').getByRole('link', { name: 'Sign in' }).click();
    await expect(page.getByTestId('header').getByRole('link', { name: 'Sign in' })).toHaveCount(0);
    await expect(page).toHaveURL(/\/home$/);
    expect(await prompts(page)).toEqual([{ get: 'immediate' }]);
});

test('a device that used a passkey before is prompted on load, and cancelling leaves the form usable', async ({ page }) => {
    await fakeWebAuthn(page, { conditional: false, getError: 'NotAllowedError', createCapability: false });
    await page.addInitScript(() => window.localStorage.setItem('device_has_passkey', 'true'));
    await mockApi(page, { role: 'guest', extra: passkeySignIn() });
    await page.goto('/login');
    await expect.poll(() => prompts(page)).toEqual([{ get: 'modal' }]);
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Sign in with a passkey/ })).toBeEnabled();
});

test('signing out does not prompt for the passkey again', async ({ page }) => {
    await fakeWebAuthn(page, { conditional: false, immediate: true, createCapability: false });
    await page.addInitScript(() => window.localStorage.setItem('device_has_passkey', 'true'));
    await mockApi(page, { role: 'member', extra: [options()] });
    await page.goto('/home');
    await page.getByTestId('header').getByRole('button', { name: /profile|account|menu/i }).last().click();
    await page.getByRole('menuitem', { name: 'Sign out' }).click();
    await expect(page.getByRole('form', { name: 'Sign in' })).toBeVisible();
    await page.waitForTimeout(500);
    expect(await prompts(page)).toEqual([]);
});

const hint = (page: Page) => page.evaluate(() => window.localStorage.getItem('device_has_passkey'));
const refused = (status: number, error: string) => HttpResponse.json({ error, statusCode: status }, { status });
const passwordSignIn = async (page: Page) => {
    await page.getByLabel('Email Address').fill('james.hartley@example.com');
    await page.locator('#password').fill('secret-password');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
};

function held() {
    let release = () => {};
    const wait = new Promise<void>(resolve => { release = resolve; });
    return { wait, release: () => release() };
}

for (const late of ['refused', 'accepted']) {
    test(`a password sign-in is not disturbed when the held passkey options are ${late} late`, async ({ page }) => {
        const passkey = held();
        const login = held();
        await fakeWebAuthn(page, { conditional: true, createCapability: false });
        await page.addInitScript(() => window.localStorage.setItem('device_has_passkey', 'true'));
        const asked = page.waitForRequest(/auth\/passkey\/options/);
        await mockApi(page, { role: 'guest', extra: [
            http.post(`${apiUrl}/auth/passkey/options`, async () => {
                await passkey.wait;
                return late === 'refused' ? refused(403, 'Forbidden') : HttpResponse.json({ flowId: 'flow-1', options: { challenge: 'Y2hhbGxlbmdl', allowCredentials: [] } });
            }),
            http.post(`${apiUrl}/auth/login`, async () => { await login.wait; return HttpResponse.json({ token: token('member') }); }),
            signedIn(), refreshed()
        ] });
        await page.goto('/login');
        await asked;
        await passwordSignIn(page);
        passkey.release();
        await page.waitForTimeout(300);
        await expect(page).toHaveURL(/\/login$/);
        login.release();
        await expect(page).toHaveURL(/\/home$/);
        expect(await prompts(page)).toEqual([]);
    });
}

test('refused passkey options on load stay silent on the sign-in form', async ({ page }) => {
    await fakeWebAuthn(page, { conditional: true, createCapability: false });
    await page.addInitScript(() => window.localStorage.setItem('device_has_passkey', 'true'));
    let asked = 0;
    await mockApi(page, { role: 'guest', extra: [http.post(`${apiUrl}/auth/passkey/options`, () => { asked++; return refused(403, 'Forbidden'); })] });
    await page.goto('/login');
    await expect.poll(() => asked).toBe(2);
    await page.waitForTimeout(200);
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('alert')).toHaveCount(0);
});

test('a failed background passkey offer keeps the incorrect password message', async ({ page }) => {
    await fakeWebAuthn(page, { conditional: true, createCapability: false });
    let asked = 0;
    await mockApi(page, { role: 'guest', extra: [
        http.post(`${apiUrl}/auth/passkey/options`, () => { asked++; return refused(500, 'Passkeys are unavailable'); }),
        http.post(`${apiUrl}/auth/login`, () => refused(400, 'Incorrect password'))
    ] });
    await page.goto('/login');
    await expect.poll(() => asked).toBe(1);
    await passwordSignIn(page);
    await expect.poll(() => asked).toBe(2);
    await page.waitForTimeout(200);
    await expect(page.getByRole('alert')).toHaveText(/Incorrect password/);
});

for (const [result, stored] of [['saved', 'true'], ['rejected', null]] as const) {
    test(`a new passkey that the server ${result} ${stored ? 'marks' : 'does not mark'} this device`, async ({ page }) => {
        await fakeWebAuthn(page, { conditional: false, createCapability: false });
        await mockProfile(page, { extra: [
            http.post(`${apiUrl}/passkeys/options`, () => HttpResponse.json({ flowId: 'flow-9', options: { challenge: 'Y2hhbGxlbmdl', user: { id: 'dXNlcg', name: 'james', displayName: 'James Hartley' }, rp: { name: 'UKSF' }, pubKeyCredParams: [] } })),
            http.post(`${apiUrl}/passkeys`, () => result === 'saved' ? HttpResponse.json({ ...passkeys.passkeys[0], id: 'pk9', name: 'New laptop' }) : refused(500, 'Passkey was not saved'))
        ] });
        await page.goto('/profile');
        await page.getByRole('button', { name: 'Add a passkey' }).click();
        await expect(page.getByText(result === 'saved' ? 'New laptop' : 'Passkey was not saved')).toBeVisible();
        expect(await hint(page)).toBe(stored);
    });
}

test('removing one of several passkeys keeps this device marked, and removing the last clears it', async ({ page }) => {
    await fakeWebAuthn(page, { conditional: false, createCapability: false });
    await page.addInitScript(() => window.localStorage.setItem('device_has_passkey', 'true'));
    await mockProfile(page, { passkeys: { hasPassword: true, passkeys: passkeys.passkeys.slice(0, 2) } });
    await page.goto('/profile');
    const options = page.getByRole('region', { name: 'Sign-in' }).getByRole('button', { name: / options$/ });
    for (const [left, mark] of [[1, 'true'], [0, null]] as const) {
        await options.first().click();
        await page.getByRole('menuitem', { name: 'Remove passkey' }).click();
        await page.getByRole('dialog').getByRole('button', { name: 'Remove passkey' }).click();
        await expect(options).toHaveCount(left);
        expect(await hint(page)).toBe(mark);
    }
});

const creationOptions = (path: string) => http.post(`${apiUrl}${path}`, () => HttpResponse.json({ flowId: 'flow-9', options: { challenge: 'Y2hhbGxlbmdl', user: { id: 'dXNlcg', name: 'james', displayName: 'James Hartley' }, rp: { name: 'UKSF' }, pubKeyCredParams: [] } }));

for (const added of [false, true]) {
    test(added ? 'adding a passkey as the old one is removed keeps this device marked' : 'removing the last two passkeys together clears the device mark', async ({ page }) => {
        const answers = held();
        await fakeWebAuthn(page, { conditional: false, createCapability: false });
        await page.addInitScript(() => window.localStorage.setItem('device_has_passkey', 'true'));
        await mockProfile(page, { passkeys: { hasPassword: true, passkeys: passkeys.passkeys.slice(0, added ? 1 : 2) }, extra: [
            creationOptions('/passkeys/options'),
            http.post(`${apiUrl}/passkeys`, async () => { await answers.wait; return HttpResponse.json({ ...passkeys.passkeys[0], id: 'pk9', name: 'New laptop' }); }),
            http.delete(`${apiUrl}/passkeys/:id`, async () => { await answers.wait; return new HttpResponse(null, { status: 200 }); })
        ] });
        await page.goto('/profile');
        const remove = async (name: string) => {
            await page.getByRole('button', { name: `${name} options` }).click();
            await page.getByRole('menuitem', { name: 'Remove passkey' }).click();
            const sent = page.waitForRequest(request => request.method() === 'DELETE');
            await page.getByRole('dialog').getByRole('button', { name: 'Remove passkey' }).click();
            await sent;
        };
        if (added) await page.getByRole('button', { name: 'Add a passkey' }).click();
        await remove('MacBook Pro');
        if (!added) await remove('Bitwarden');
        answers.release();
        await expect(page.getByRole('button', { name: 'MacBook Pro options' })).toHaveCount(0);
        await expect(page.getByRole('button', { name: 'Bitwarden options' })).toHaveCount(0);
        await expect(page.getByRole('button', { name: 'New laptop options' })).toHaveCount(added ? 1 : 0);
        expect(await hint(page)).toBe(added ? 'true' : null);
    });
}

test('a saved passkey is listed even when the browser cannot store the device mark', async ({ page }) => {
    await fakeWebAuthn(page, { conditional: false, createCapability: false });
    await page.addInitScript(() => {
        const setItem = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key: string, value: string) {
            if (key === 'device_has_passkey') throw new DOMException('full', 'QuotaExceededError');
            setItem.call(this, key, value);
        };
    });
    await mockProfile(page, { extra: [creationOptions('/passkeys/options'), http.post(`${apiUrl}/passkeys`, () => HttpResponse.json({ ...passkeys.passkeys[0], id: 'pk9', name: 'New laptop' }))] });
    await page.goto('/profile');
    await page.getByRole('button', { name: 'Add a passkey' }).click();
    await expect(page.getByText('New laptop')).toBeVisible();
    await expect(page.getByText('Passkey creation failed')).toHaveCount(0);
});
