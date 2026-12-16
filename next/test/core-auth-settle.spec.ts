import { test, expect } from '@playwright/test';
import { ApiClient } from '../src/core/api';
import { Auth } from '../src/core/auth';
import { Session } from '../src/core/session';
import { MemoryStorage } from './core-double';
import { HeldFetch, roleToken } from './core-held-fetch';

const admin = roleToken(['ADMIN']);
const viewed = roleToken(['MEMBER'], { impersonator: 'admin-1' });

function tab(held: HeldFetch) {
    const local = new MemoryStorage();
    const storage = new MemoryStorage();
    const session = new Session(storage, local);
    const auth = new Auth(new ApiClient('https://api.example', () => session.token, held.fetch), session);
    return { held, local, storage, auth };
}

function delayLock() {
    const previous = globalThis.navigator;
    let ran = false;
    const aborted = () => Object.assign(new Error('The operation was aborted'), { name: 'AbortError' });
    const locks = {
        request(_name: string, optionsOrCallback: unknown, maybeCallback?: unknown): Promise<unknown> {
            const callback = (typeof optionsOrCallback === 'function' ? optionsOrCallback : maybeCallback) as () => unknown;
            const options = typeof optionsOrCallback === 'function' ? {} : (optionsOrCallback as { signal?: AbortSignal } | undefined);
            const signal = options?.signal;
            if (signal?.aborted) return Promise.reject(aborted());
            return new Promise((resolve, reject) => {
                try { callback(); ran = true; }
                catch (error) { reject(error); return; }
                const fail = () => reject(aborted());
                if (signal?.aborted) { fail(); return; }
                signal?.addEventListener('abort', fail, { once: true });
                void resolve;
            });
        }
    };
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { ...previous, locks } });
    return { ran: () => ran, restore: () => Object.defineProperty(globalThis, 'navigator', { configurable: true, value: previous }) };
}

async function untilAccounts(held: HeldFetch, obtain: string, token: string) {
    await held.reply(obtain, { token });
    await held.reply('/auth/refresh', { token }, 200, token);
    await held.reply('/accounts', { id: 'user-new', membershipState: 2 }, 200, token);
}

const turns = [
    { name: 'password sign-in', obtain: '/auth/login', start: (auth: Auth, signal: AbortSignal) => auth.login('a@example.com', 'secret', false, signal) },
    { name: 'passkey sign-in', obtain: '/auth/passkey', start: (auth: Auth, signal: AbortSignal) => auth.loginWithPasskey({ flowId: 'flow', credential: { id: 'key' } }, false, signal) },
    { name: 'password reset', obtain: '/auth/passwordReset/code-1', start: (auth: Auth, signal: AbortSignal) => auth.resetPassword('code-1', 'a@example.com', 'secret', false, signal) },
    { name: 'password signup', obtain: '/accounts/create', start: (auth: Auth, signal: AbortSignal) => auth.signup({ email: 'a@example.com', password: 'secret' }, signal) },
    { name: 'passkey signup', obtain: '/accounts/create', start: (auth: Auth, signal: AbortSignal) => auth.signup({ email: 'a@example.com', passkey: { flowId: 'flow', credential: { id: 'key' } } }, signal) }
];

for (const turn of turns) {
    test(`aborting a ${turn.name} after the lock callback keeps the token and account together`, async () => {
        const gate = delayLock();
        try {
            const { held, storage, auth } = tab(new HeldFetch());
            const screen = new AbortController();
            const running = turn.start(auth, screen.signal);
            await untilAccounts(held, turn.obtain, 'new-token');
            await expect.poll(() => gate.ran(), `${turn.name} never entered the session lock`).toBe(true);
            screen.abort();
            const settled = await Promise.race([
                running.then(() => 'resolved', (error: Error) => error.name),
                new Promise(resolve => setTimeout(() => resolve('pending'), 400))
            ]);
            const account = auth.getSnapshot().account?.id ?? null;
            expect([settled, storage.getItem('access_token'), account], `${turn.name} split the commit`).toEqual(['resolved', 'new-token', 'user-new']);
        } finally {
            gate.restore();
        }
    });
}

async function signed(held: HeldFetch, auth: Auth, token: string, id: string) {
    const login = auth.login('admin@example.com', 'secret', true);
    await held.reply('/auth/login', { token: admin });
    await held.reply('/auth/refresh', { token: admin }, 200, admin);
    await held.reply('/accounts', { id: 'admin-1', membershipState: 2 }, 200, admin);
    await login;
    if (token === admin) return;
    const switched = auth.impersonate('user-2');
    await held.reply('/auth/impersonate?accountId=user-2', { token }, 200, admin);
    await held.reply('/auth/refresh', { token }, 200, token);
    await held.reply('/accounts', { id, membershipState: 2 }, 200, token);
    await switched;
}

for (const change of [
    { name: 'impersonation', path: '/auth/impersonate?accountId=user-2', from: admin, fromId: 'admin-1', start: (auth: Auth, signal: AbortSignal) => auth.impersonate('user-2', signal) },
    { name: 'stop-impersonation', path: '/auth/impersonate/stop', from: viewed, fromId: 'user-2', start: (auth: Auth, signal: AbortSignal) => auth.stopImpersonating(signal) }
]) {
    test(`aborting ${change.name} after the lock callback keeps the token and account together`, async () => {
        const { held, storage, auth } = tab(new HeldFetch());
        await signed(held, auth, change.from, change.fromId);
        const gate = delayLock();
        try {
            const screen = new AbortController();
            const running = change.start(auth, screen.signal);
            await held.reply(change.path, { token: 'switched' }, 200, change.from);
            await held.reply('/auth/refresh', { token: 'switched' }, 200, 'switched');
            await held.reply('/accounts', { id: 'other', membershipState: 2 }, 200, 'switched');
            await expect.poll(() => gate.ran(), `${change.name} never entered the session lock`).toBe(true);
            screen.abort();
            const settled = await Promise.race([
                running.then(() => 'resolved', (error: Error) => error.name),
                new Promise(resolve => setTimeout(() => resolve('pending'), 400))
            ]);
            expect([settled, storage.getItem('access_token'), auth.getSnapshot().account?.id], `${change.name} split the commit`).toEqual(['resolved', 'switched', 'other']);
        } finally {
            gate.restore();
        }
    });
}

test('a background refresh aborted after the lock callback does not split the commit', async () => {
    const { held, storage, auth } = tab(new HeldFetch());
    storage.setItem('access_token', 'old');
    const gate = delayLock();
    const real = globalThis.setTimeout;
    const bounds: Array<() => void> = [];
    globalThis.setTimeout = ((fn: TimerHandler, ms?: number, ...args: unknown[]) => {
        if (ms === 20_000 && typeof fn === 'function') {
            bounds.push(() => fn(...args));
            return 0 as unknown as ReturnType<typeof setTimeout>;
        }
        return real(fn, ms as number, ...args);
    }) as typeof setTimeout;
    try {
        const refresh = auth.refresh();
        await held.reply('/auth/refresh', { token: 'renewed' }, 200, 'old');
        await held.reply('/accounts', { id: 'renewed-user', membershipState: 2 }, 200, 'renewed');
        await expect.poll(() => gate.ran(), 'the refresh never entered the session lock').toBe(true);
        expect(bounds, 'the refresh did not arm the 20 second bound').toHaveLength(1);
        bounds[0]();
        const settled = await Promise.race([
            refresh.then(() => 'settled', (error: Error) => error.name),
            new Promise(resolve => setTimeout(() => resolve('pending'), 400))
        ]);
        expect([settled, storage.getItem('access_token'), auth.getSnapshot().account?.id], 'expiry split the refresh commit').toEqual(['settled', 'renewed', 'renewed-user']);
    } finally {
        globalThis.setTimeout = real;
        gate.restore();
    }
});
