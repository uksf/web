import { test, expect } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { ApiClient } from '../src/core/api';
import { Auth } from '../src/core/auth';
import { Session } from '../src/core/session';
import { apiUrl, mockApi } from './app/mock-api';
import { MemoryStorage } from './core-double';
import { HeldFetch, roleToken } from './core-held-fetch';

const admin = roleToken(['ADMIN']);
const viewed = roleToken(['MEMBER'], { impersonator: 'admin-1' });
const otherTab = 'other-tab-token';

type Before = { token: string; id: string } | null;
type Operation = { name: string; before: Before; obtain: string; run: (auth: Auth) => Promise<void> };

const operations: Operation[] = [
    { name: 'password sign-in', before: null, obtain: '/auth/login', run: auth => auth.login('a@example.com', 'secret', true) },
    { name: 'passkey sign-in', before: null, obtain: '/auth/passkey', run: auth => auth.loginWithPasskey({ flowId: 'flow', credential: { id: 'key' } }, true) },
    { name: 'password reset', before: null, obtain: '/auth/passwordReset/code-1', run: auth => auth.resetPassword('code-1', 'a@example.com', 'secret', true) },
    { name: 'impersonation', before: { token: admin, id: 'admin-1' }, obtain: '/auth/impersonate?accountId=user-2', run: auth => auth.impersonate('user-2') },
    { name: 'stopping impersonation', before: { token: viewed, id: 'user-2' }, obtain: '/auth/impersonate/stop', run: auth => auth.stopImpersonating() }
];

async function begin(before: Before) {
    const held = new HeldFetch();
    const local = new MemoryStorage();
    const storage = new MemoryStorage();
    const session = new Session(storage, local);
    const api = new ApiClient('https://api.example', () => session.token, held.fetch);
    const auth = new Auth(api, session);
    local.setItem('access_token', otherTab);
    if (before) {
        storage.setItem('access_token', before.token);
        const boot = auth.refresh();
        await held.reply('/auth/refresh', { token: before.token }, 200, before.token);
        await held.reply('/accounts', { id: before.id, membershipState: 2 }, 200, before.token);
        await boot;
    }
    return { held, local, storage, api, auth };
}

const outcome = (promise: Promise<unknown>) => Promise.race([
    promise.then(() => 'resolved', () => 'rejected'),
    new Promise(resolve => setTimeout(() => resolve('pending'), 100))
]);

async function nextBearer(held: HeldFetch, api: ApiClient): Promise<string> {
    const request = api.request('GET', '/next');
    const entry = await held.next('/next');
    entry.resolve(new Response('{}'));
    await request;
    return entry.auth;
}

async function expectIdentity(context: Awaited<ReturnType<typeof begin>>, token: string | null, id: string | null) {
    expect([context.storage.getItem('access_token'), context.local.getItem('access_token')]).toEqual([token, otherTab]);
    expect(context.auth.getSnapshot().account).toEqual(id ? { id, membershipState: 2 } : null);
    expect(await nextBearer(context.held, context.api)).toBe(token ? `Bearer ${token}` : '');
}

for (const operation of operations) {
    const previousToken = operation.before?.token ?? null;
    const previousId = operation.before?.id ?? null;

    test(`${operation.name} keeps the previous identity when the account request fails`, async () => {
        const context = await begin(operation.before);
        const run = operation.run(context.auth);
        await context.held.reply(operation.obtain, { token: 'candidate' });
        await context.held.reply('/auth/refresh', { token: 'candidate-2' }, 200, 'candidate');
        await context.held.reply('/accounts', { error: 'boom', statusCode: 500 }, 500, 'candidate-2');
        await expect(run).rejects.toMatchObject({ statusCode: 500 });
        await expectIdentity(context, previousToken, previousId);
    });

    test(`${operation.name} keeps the previous identity when the refresh loses the network`, async () => {
        const context = await begin(operation.before);
        const run = operation.run(context.auth);
        await context.held.reply(operation.obtain, { token: 'candidate' });
        (await context.held.next('/auth/refresh', 'candidate')).reject(new Error('offline'));
        await expect(run).rejects.toMatchObject({ statusCode: 0 });
        await expectIdentity(context, previousToken, previousId);
    });

    test(`${operation.name} released after logout signs nobody in and never settles`, async () => {
        const context = await begin(operation.before);
        const run = operation.run(context.auth);
        const obtained = await context.held.next(operation.obtain);
        context.auth.logout();
        obtained.resolve(new Response(JSON.stringify({ token: 'candidate' })));
        expect(await outcome(run)).toBe('rejected');
        expect(context.held.pending.map(entry => entry.url)).toEqual([]);
        await expectIdentity(context, null, null);
    });

    test(`${operation.name} released after a newer sign-in leaves the newer identity`, async () => {
        const context = await begin(operation.before);
        const run = operation.run(context.auth);
        void run.catch(() => undefined);
        await context.held.reply(operation.obtain, { token: 'candidate' });
        await context.held.reply('/auth/refresh', { token: 'candidate-2' }, 200, 'candidate');
        const stale = await context.held.next('/accounts', 'candidate-2');
        const newer = context.auth.login('b@example.com', 'secret', false);
        await context.held.reply('/auth/login', { token: 'newer' });
        await context.held.reply('/auth/refresh', { token: 'newer-2' }, 200, 'newer');
        await context.held.reply('/accounts', { id: 'user-b', membershipState: 2 }, 200, 'newer-2');
        await newer;
        stale.resolve(new Response(JSON.stringify({ id: 'user-stale', membershipState: 2 })));
        expect(await outcome(run)).toBe('rejected');
        await expectIdentity(context, 'newer-2', 'user-b');
    });
}

test('a failed stop settles a held impersonation without committing it or leaving the spinner', async ({ page }) => {
    let releaseImpersonate = () => undefined;
    const held = new Promise<ReturnType<typeof HttpResponse.json>>(resolve => { releaseImpersonate = () => resolve(HttpResponse.json({ token: 'late-view' })); });
    await mockApi(page, {
        role: 'admin',
        claims: { impersonator: 'admin-1' },
        extra: [
            http.get(`${apiUrl}/accounts/active`, () => HttpResponse.json([{ id: 'acc-gallagher', displayName: 'Pte.Gallagher.S' }])),
            http.get(`${apiUrl}/auth/impersonate`, () => held),
            http.post(`${apiUrl}/auth/impersonate/stop`, () => HttpResponse.json({ error: 'Stop failed', statusCode: 500 }, { status: 500 }))
        ]
    });
    await page.goto('/admin/tools');
    await page.getByRole('combobox', { name: 'Select account to impersonate' }).click();
    await page.getByRole('option', { name: 'Pte.Gallagher.S' }).click();
    await page.getByRole('button', { name: 'Impersonate' }).click();
    await expect(page.getByRole('button', { name: 'Impersonate' })).toHaveAttribute('aria-busy', 'true');
    await page.getByRole('button', { name: 'Profile menu' }).click();
    await page.getByRole('menuitem', { name: /Stop viewing as James/ }).click();
    await expect(page.getByRole('dialog', { name: 'Stop failed' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Impersonate' })).not.toHaveAttribute('aria-busy');
    await expect(page.getByRole('button', { name: 'Impersonate' })).toBeEnabled();
    releaseImpersonate();
    await page.waitForTimeout(400);
    await expect(page).toHaveURL(/\/admin\/tools$/);
    expect(await page.evaluate(() => window.sessionStorage.getItem('access_token'))).not.toBe('late-view');
});
