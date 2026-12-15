import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { accounts, apiUrl, mockApi, token } from './mock-api';

type Fake = { conditional: boolean; getError?: string; createCapability: boolean };

async function fakeWebAuthn(page: Page, fake: Fake) {
    await page.addInitScript((options: Fake) => {
        const bytes = (text: string) => new TextEncoder().encode(text).buffer;
        const log: Record<string, unknown>[] = [];
        (window as unknown as { webauthn: typeof log }).webauthn = log;
        class FakeCredential {}
        Object.assign(FakeCredential, {
            isConditionalMediationAvailable: async () => options.conditional,
            getClientCapabilities: async () => ({ conditionalCreate: options.createCapability }),
            signalUnknownCredential: async (value: unknown) => { log.push({ signal: value }); }
        });
        Object.defineProperty(window, 'PublicKeyCredential', { value: FakeCredential, configurable: true });
        Object.defineProperty(navigator, 'credentials', { configurable: true, value: {
            get: (request: CredentialRequestOptions) => {
                log.push({ get: request.mediation ?? 'modal' });
                if (request.mediation !== 'conditional' && options.getError) return Promise.reject(new DOMException('cancelled', options.getError));
                return new Promise((resolve, reject) => {
                    request.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
                    if (request.mediation === 'conditional' && !options.conditional) return;
                    resolve({ id: 'cred-1', rawId: bytes('cred-1'), type: 'public-key', response: { clientDataJSON: bytes('c'), authenticatorData: bytes('a'), signature: bytes('s'), userHandle: null }, getClientExtensionResults: () => ({}) });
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
