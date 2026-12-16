import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { accounts, apiUrl, mockApi, token } from './mock-api';

type Fake = { conditional: boolean; getError?: string; createCapability: boolean; holdConditional?: boolean; holdModal?: boolean };

async function fakeWebAuthn(page: Page, fake: Fake) {
    await page.addInitScript((options: Fake) => {
        const bytes = (text: string) => new TextEncoder().encode(text).buffer;
        const log: Record<string, unknown>[] = [];
        (window as unknown as { webauthn: typeof log }).webauthn = log;
        class FakeCredential {}
        Object.assign(FakeCredential, {
            isConditionalMediationAvailable: () => options.holdConditional
                ? new Promise(resolve => { (window as unknown as { releaseConditional: typeof resolve }).releaseConditional = resolve; })
                : Promise.resolve(options.conditional),
            getClientCapabilities: async () => ({ conditionalCreate: options.createCapability }),
            signalUnknownCredential: async (value: unknown) => { log.push({ signal: value }); }
        });
        Object.defineProperty(window, 'PublicKeyCredential', { value: FakeCredential, configurable: true });
        Object.defineProperty(navigator, 'credentials', { configurable: true, value: {
            get: (request: CredentialRequestOptions) => {
                log.push({ get: request.mediation ?? 'modal' });
                if (request.mediation !== 'conditional' && options.getError) return Promise.reject(new DOMException('cancelled', options.getError));
                const credential = { id: 'cred-1', rawId: bytes('cred-1'), type: 'public-key', response: { clientDataJSON: bytes('c'), authenticatorData: bytes('a'), signature: bytes('s'), userHandle: null }, getClientExtensionResults: () => ({}) };
                return new Promise((resolve, reject) => {
                    request.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
                    if (request.mediation !== 'conditional' && options.holdModal) {
                        (window as unknown as { releasePasskey: () => void }).releasePasskey = () => resolve(credential);
                        return;
                    }
                    if (request.mediation === 'conditional' && !options.conditional) return;
                    resolve(credential);
                });
            },
            create: async (request: CredentialCreationOptions & { mediation?: string }) => {
                log.push({ create: request.mediation });
                return { id: 'new-1', rawId: bytes('new-1'), type: 'public-key', response: { clientDataJSON: bytes('c'), attestationObject: bytes('o'), getTransports: () => ['internal', 'carrier-pigeon'] }, getClientExtensionResults: () => ({}) };
            }
        } });
    }, fake);
}

const signedIn = () => http.get(`${apiUrl}/accounts`, () => HttpResponse.json(accounts.member));
const refreshed = () => http.get(`${apiUrl}/auth/refresh`, () => HttpResponse.json({ token: token('member') }));
const options = () => http.post(`${apiUrl}/auth/passkey/options`, () => HttpResponse.json({ flowId: 'flow-1', options: { challenge: 'Y2hhbGxlbmdl', allowCredentials: [] } }));

test('a passkey from autofill signs in without a click', async ({ page }) => {
    await fakeWebAuthn(page, { conditional: true, createCapability: false });
    const bodies: unknown[] = [];
    const { calls } = await mockApi(page, { role: 'guest', extra: [signedIn(), refreshed(), options(), http.post(`${apiUrl}/auth/passkey`, async ({ request }) => { bodies.push(await request.json()); return HttpResponse.json({ token: token('member') }); })] });
    await page.goto('/login');
    await expect(page).toHaveURL(/\/home$/);
    expect(calls).toContain('POST /auth/passkey');
    expect(bodies[0]).toMatchObject({ flowId: 'flow-1', credential: { id: 'cred-1', rawId: 'Y3JlZC0x', type: 'public-key', response: { userHandle: null } } });
    expect(await page.evaluate(() => (window as unknown as { webauthn: unknown[] }).webauthn)).toEqual([{ get: 'conditional' }]);
});

test('a cancelled passkey prompt shows no error and an unknown passkey is signalled', async ({ page }) => {
    await fakeWebAuthn(page, { conditional: false, getError: 'NotAllowedError', createCapability: false });
    await mockApi(page, { role: 'guest', extra: [options()] });
    await page.goto('/login');
    await page.getByRole('button', { name: /Sign in with a passkey/ }).click();
    await expect(page.getByRole('button', { name: /Sign in with a passkey/ })).toBeEnabled();
    await expect(page.getByRole('alert')).toHaveCount(0);

    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await fakeWebAuthn(page, { conditional: false, createCapability: false });
    await mockApi(page, { role: 'guest', extra: [options(), http.post(`${apiUrl}/auth/passkey`, () => HttpResponse.json({ error: 'That passkey is not registered', statusCode: 404 }, { status: 404 }))] });
    await page.goto('/login');
    await page.getByRole('button', { name: /Sign in with a passkey/ }).click();
    await expect(page.getByRole('alert')).toHaveText(/That passkey is not registered/);
    const log = await page.evaluate(() => (window as unknown as { webauthn: unknown[] }).webauthn);
    expect(log).toContainEqual({ signal: { rpId: '127.0.0.1', credentialId: 'cred-1' } });
});

test('the empty password field takes a click, and only a rejected password marks it red', async ({ page }) => {
    await fakeWebAuthn(page, { conditional: false, createCapability: false });
    await mockApi(page, { role: 'guest', extra: [
        http.post(`${apiUrl}/auth/passkey/options`, () => HttpResponse.error()),
        http.post(`${apiUrl}/auth/login`, () => HttpResponse.json({ error: 'Incorrect password', statusCode: 400 }, { status: 400 }))] });
    await page.goto('/login');
    const password = page.locator('#password');
    expect((await password.boundingBox())!.height).toBeGreaterThan(16);
    await page.getByRole('button', { name: /Sign in with a passkey/ }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(password.locator('..')).not.toHaveClass(/\bbad\b/);
    await password.click();
    await expect(password).toBeFocused();
    await page.getByLabel('Email Address').fill('james.hartley@example.com');
    await password.fill('wrong');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page.getByRole('alert')).toHaveText(/Incorrect password/);
    await expect(password.locator('..')).toHaveClass(/\bbad\b/);
});

async function fillAndSubmit(page: Page, honeypot = '') {
    await page.getByLabel('Email Address').fill('james.hartley@example.com');
    await page.locator('#password').locator('..').click();
    await page.keyboard.type('secret-password');
    if (honeypot) await page.locator('input[name="formName"]').fill(honeypot, { force: true });
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

test('a filled honeypot blocks password sign-in', async ({ page }) => {
    const { calls } = await mockApi(page, { role: 'guest' });
    await page.goto('/login');
    await fillAndSubmit(page, 'bot');
    await expect(page).toHaveURL(/\/login$/);
    expect(calls).not.toContain('POST /auth/login');
});

test('password sign-in offers the password manager a passkey when the account has none', async ({ page }) => {
    await fakeWebAuthn(page, { conditional: false, createCapability: true });
    const saved: unknown[] = [];
    const { calls } = await mockApi(page, { role: 'guest', extra: [signedIn(), refreshed(),
        http.get(`${apiUrl}/passkeys`, () => HttpResponse.json({ passkeys: [] })),
        http.post(`${apiUrl}/passkeys/options/automatic`, () => HttpResponse.json({ flowId: 'flow-2', options: { challenge: 'Y2hhbGxlbmdl', user: { id: 'dXNlcg', name: 'james', displayName: 'James' }, rp: { name: 'UKSF' }, pubKeyCredParams: [] } })),
        http.post(`${apiUrl}/passkeys`, async ({ request }) => { saved.push(await request.json()); return HttpResponse.json({ id: 'p1' }); })] });
    await page.goto('/login');
    await fillAndSubmit(page);
    await expect(page).toHaveURL(/\/home$/);
    await expect.poll(() => saved.length).toBe(1);
    expect(saved[0]).toMatchObject({ flowId: 'flow-2', credential: { id: 'new-1', response: { transports: ['internal'] } } });
    expect(calls).toContain('POST /auth/login');
    expect(await page.evaluate(() => (window as unknown as { webauthn: unknown[] }).webauthn)).toContainEqual({ create: 'conditional' });
});

const later = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const count = (calls: string[], call: string) => calls.filter(item => item === call).length;
const typeInto = async (page: Page, id: string, value: string) => { await page.locator(`#${id}`).locator('..').click(); await page.keyboard.type(value); };

test('a sign-in whose account fails to load stays on the form and keeps the return path', async ({ page }) => {
    await fakeWebAuthn(page, { conditional: false, createCapability: false });
    await page.addInitScript(() => { if (!window.localStorage.getItem('auth_redirect_url')) window.localStorage.setItem('auth_redirect_url', '/profile'); });
    await mockApi(page, { role: 'guest', extra: [refreshed(), http.get(`${apiUrl}/accounts`, () => HttpResponse.json({ error: 'Accounts are unavailable', statusCode: 500 }, { status: 500 }))] });
    await page.goto('/login');
    await fillAndSubmit(page);
    await expect(page.getByRole('alert')).toHaveText(/Accounts are unavailable/);
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.locator('#password').locator('..')).not.toHaveClass(/\bbad\b/);
    await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeEnabled();
    expect(await page.evaluate(() => window.localStorage.getItem('auth_redirect_url'))).toBe('/profile');
});

test('a reset request sends one email however often it is submitted', async ({ page }) => {
    await fakeWebAuthn(page, { conditional: false, createCapability: false });
    const { calls } = await mockApi(page, { role: 'guest', extra: [http.post(`${apiUrl}/auth/passwordReset`, async () => { await later(400); return new HttpResponse(null, { status: 200 }); })] });
    await page.goto('/login');
    await page.getByRole('button', { name: 'Reset Password' }).click();
    await page.getByLabel('Email').fill('tom.mercer@example.com');
    await page.getByRole('button', { name: 'Send reset link' }).click();
    await page.getByLabel('Email').press('Enter');
    await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
    expect(count(calls, 'POST /auth/passwordReset')).toBe(1);
});

test('a reset code is submitted once and an invalid link states the real lifetime', async ({ page }) => {
    await fakeWebAuthn(page, { conditional: false, createCapability: false });
    const invalid = () => HttpResponse.json({ error: 'Password reset failed (Invalid code)', statusCode: 400 }, { status: 400 });
    const { calls } = await mockApi(page, { role: 'guest', extra: [http.post(`${apiUrl}/auth/passwordReset/reset-code`, async () => { await later(400); return invalid(); })] });
    await page.goto('/login?reset=reset-code');
    await page.getByLabel('Email').fill('tom.mercer@example.com');
    await typeInto(page, 'password', 'a-long-password');
    await typeInto(page, 'confirm', 'a-long-password');
    await page.getByRole('button', { name: 'Set password and sign in' }).click();
    await page.locator('#confirm').press('Enter');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('That reset link is not valid');
    await expect(dialog).toContainText('Reset links work once and for 30 minutes');
    expect(count(calls, 'POST /auth/passwordReset/reset-code')).toBe(1);
    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(page.getByRole('button', { name: 'Set password and sign in' })).toBeEnabled();
});

test('leaving sign-in before passkey autofill is ready starts no passkey request', async ({ page }) => {
    await fakeWebAuthn(page, { conditional: true, createCapability: false, holdConditional: true });
    const { calls } = await mockApi(page, { role: 'guest', extra: [options()] });
    await page.goto('/login');
    await expect.poll(() => page.evaluate(() => typeof (window as unknown as { releaseConditional?: unknown }).releaseConditional)).toBe('function');
    await page.getByRole('link', { name: 'Apply to join' }).click();
    await expect(page).toHaveURL(/\/application/);
    await expect(page.getByRole('form', { name: 'Sign in' })).toHaveCount(0);
    await page.evaluate(() => (window as unknown as { releaseConditional: (value: boolean) => void }).releaseConditional(true));
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => (window as unknown as { webauthn: unknown[] }).webauthn)).toEqual([]);
    expect(calls).not.toContain('POST /auth/passkey/options');
});

for (const stage of ['refresh', 'account load'] as const) {
    test(`an issued token rejected at ${stage} leaves no token behind and keeps the form usable`, async ({ page }) => {
        await fakeWebAuthn(page, { conditional: false, createCapability: false });
        await page.addInitScript(() => { if (!window.localStorage.getItem('auth_redirect_url')) window.localStorage.setItem('auth_redirect_url', '/profile'); });
        const rejected = () => HttpResponse.json({ error: 'Session expired', statusCode: 401 }, { status: 401 });
        const extra = stage === 'refresh' ? [http.get(`${apiUrl}/auth/refresh`, rejected)] : [refreshed(), http.get(`${apiUrl}/accounts`, rejected)];
        await mockApi(page, { role: 'guest', extra });
        await page.goto('/login');
        await fillAndSubmit(page);
        await expect(page.getByRole('alert')).toHaveText(/Session expired/);
        await expect(page).toHaveURL(/\/login$/);
        await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeEnabled();
        expect(await page.evaluate(() => [
            window.sessionStorage.getItem('access_token'), window.localStorage.getItem('access_token'), window.localStorage.getItem('auth_redirect_url')
        ])).toEqual([null, null, '/profile']);
    });
}

test('an abandoned passkey prompt does not cancel a later password sign-in', async ({ page }) => {
    await fakeWebAuthn(page, { conditional: false, createCapability: false, holdModal: true });
    let releaseLogin = (_response: ReturnType<typeof HttpResponse.json>) => undefined;
    const heldLogin = new Promise<ReturnType<typeof HttpResponse.json>>(resolve => { releaseLogin = resolve; });
    const { calls } = await mockApi(page, { role: 'guest', extra: [options(), signedIn(), refreshed(), http.post(`${apiUrl}/auth/login`, () => heldLogin)] });
    await page.goto('/login');
    await page.getByRole('button', { name: /Sign in with a passkey/ }).click();
    await expect.poll(() => page.evaluate(() => typeof (window as unknown as { releasePasskey?: unknown }).releasePasskey)).toBe('function');
    await page.getByRole('button', { name: 'Reset Password' }).click();
    await page.getByRole('button', { name: 'Return to sign in' }).click();
    await fillAndSubmit(page);
    await expect.poll(() => calls.filter(call => call === 'POST /auth/login').length).toBe(1);
    await page.evaluate(() => (window as unknown as { releasePasskey: () => void }).releasePasskey());
    releaseLogin(HttpResponse.json({ token: token('member') }));
    await expect(page).toHaveURL(/\/home$/);
    expect(calls).not.toContain('POST /auth/passkey');
    expect(await page.evaluate(() => window.sessionStorage.getItem('access_token'))).toBe(token('member'));
});

test('signing out of a temporary session does not restore another remembered account', async ({ page }) => {
    const alice = token('member', { sub: 'alice' });
    const bob = token('member', { sub: 'bob' });
    const aliceAccount = { id: 'alice', membershipState: 2, displayName: 'Cpl.Alice.A', firstname: 'Alice', lastname: 'Adams', email: 'alice@example.com' };
    const bobAccount = { id: 'bob', membershipState: 2, displayName: 'Pte.Bob.B', firstname: 'Bob', lastname: 'Brown', email: 'bob@example.com' };
    const bearers: string[] = [];
    let refreshes = 0;
    let releaseUpdate = (_response: ReturnType<typeof HttpResponse.json>) => undefined;
    const heldUpdate = new Promise<ReturnType<typeof HttpResponse.json>>(resolve => { releaseUpdate = resolve; });
    await page.addInitScript(({ aliceToken, bobToken }) => {
        window.localStorage.setItem('access_token', bobToken);
        window.localStorage.setItem('access_owner', 'bob-owner');
        window.sessionStorage.setItem('access_token', aliceToken);
        window.sessionStorage.setItem('access_persistent', 'false');
        window.sessionStorage.setItem('access_owner', 'alice-owner');
    }, { aliceToken: alice, bobToken: bob });
    const { hubs } = await mockApi(page, { role: 'guest', extra: [
        http.get(`${apiUrl}/auth/refresh`, ({ request }) => {
            const auth = request.headers.get('authorization') ?? '';
            bearers.push(auth);
            refreshes += 1;
            if (auth === `Bearer ${bob}`) return HttpResponse.json({ token: bob });
            if (refreshes === 1) return HttpResponse.json({ token: alice });
            return heldUpdate;
        }),
        http.get(`${apiUrl}/accounts`, ({ request }) => HttpResponse.json(request.headers.get('authorization') === `Bearer ${bob}` ? bobAccount : aliceAccount))
    ] });
    await page.goto('/home');
    await expect(page.getByRole('button', { name: 'Profile menu' })).toHaveText('AA');
    await expect.poll(() => hubs.connected('account')).toBe(true);
    hubs.send('account', 'ReceiveAccountUpdate');
    await expect.poll(() => refreshes).toBe(2);
    hubs.send('account', 'ReceiveAccountUpdate');
    await page.waitForTimeout(600);
    await page.getByRole('button', { name: 'Profile menu' }).click();
    await page.getByRole('menuitem', { name: /Sign out/ }).click();
    releaseUpdate(HttpResponse.json({ token: alice }));
    await page.waitForTimeout(1000);
    expect(bearers.filter(auth => auth === `Bearer ${bob}`)).toEqual([]);
    await expect(page).toHaveURL(/\/login$/);
    expect(await page.evaluate(() => [window.sessionStorage.getItem('access_token'), window.localStorage.getItem('access_token')])).toEqual([null, bob]);
    await expect(page.getByRole('button', { name: 'Profile menu' })).toHaveCount(0);
});
