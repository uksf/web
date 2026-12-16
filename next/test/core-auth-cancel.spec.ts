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
    return { held, local, storage, session, auth };
}

function installLock() {
    const previous = globalThis.navigator;
    let held = false;
    let queued = 0;
    let releaseHeld: (() => void) | null = null;
    const waiters: Array<() => void> = [];
    const aborted = () => Object.assign(new Error('The operation was aborted'), { name: 'AbortError' });
    const pump = () => {
        if (held) return;
        const next = waiters.shift();
        if (next) next();
    };
    const locks = {
        request(_name: string, optionsOrCallback: unknown, maybeCallback?: unknown): Promise<unknown> {
            const callback = (typeof optionsOrCallback === 'function' ? optionsOrCallback : maybeCallback) as () => unknown;
            const options = typeof optionsOrCallback === 'function' ? {} : (optionsOrCallback as { signal?: AbortSignal } | undefined);
            const signal = options?.signal;
            if (signal?.aborted) return Promise.reject(aborted());
            return new Promise((resolve, reject) => {
                const run = () => {
                    held = true;
                    const finish = (error?: unknown) => {
                        held = false;
                        if (error) reject(error);
                        else resolve(undefined);
                        pump();
                    };
                    try { Promise.resolve(callback()).then(() => finish(), finish); }
                    catch (error) { finish(error); }
                };
                if (!held) {
                    run();
                    return;
                }
                const queue = () => {
                    queued--;
                    signal?.removeEventListener('abort', drop);
                    if (signal?.aborted) {
                        reject(aborted());
                        pump();
                        return;
                    }
                    run();
                };
                const drop = () => {
                    const index = waiters.indexOf(queue);
                    if (index < 0) return;
                    waiters.splice(index, 1);
                    queued--;
                    reject(aborted());
                };
                signal?.addEventListener('abort', drop, { once: true });
                queued++;
                waiters.push(queue);
            });
        }
    };
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { ...previous, locks } });
    return {
        acquire: () => new Promise<() => void>(resolve => {
            void locks.request('uksf-session', () => new Promise<void>(done => {
                releaseHeld = done;
                resolve(() => { releaseHeld = null; done(); });
            }));
        }),
        waiting: () => queued,
        restore: () => {
            releaseHeld?.();
            Object.defineProperty(globalThis, 'navigator', { configurable: true, value: previous });
        }
    };
}

async function untilAccounts(held: HeldFetch, obtain: string, token: string) {
    if (obtain === '/accounts/create') {
        await held.reply('/accounts/create', { token });
        await held.reply('/auth/refresh', { token }, 200, token);
    } else {
        await held.reply(obtain, { token });
        await held.reply('/auth/refresh', { token }, 200, token);
    }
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
    test(`aborting a ${turn.name} while it waits for the session lock commits nothing`, async () => {
        const gate = installLock();
        try {
            const { held, local, storage, auth } = tab(new HeldFetch());
            const release = await gate.acquire();
            const screen = new AbortController();
            const running = turn.start(auth, screen.signal);
            await untilAccounts(held, turn.obtain, 'new-token');
            await expect.poll(() => gate.waiting(), `${turn.name} never waited for the session lock`).toBe(1);
            screen.abort();
            const settled = await Promise.race([
                running.then(() => 'resolved', (error: Error) => error.name),
                new Promise(resolve => setTimeout(() => resolve('pending'), 400))
            ]);
            expect(settled, `${turn.name} stayed queued while the lock was held`).toBe('AbortError');
            expect(gate.waiting(), `${turn.name} still queued after abort`).toBe(0);
            release();
            expect(auth.getSnapshot().account, `${turn.name} published an account`).toBeNull();
            expect([storage.getItem('access_token'), local.getItem('access_token')], `${turn.name} stored a token`).toEqual([null, null]);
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
    test(`aborting ${change.name} while it waits for the session lock leaves the current session`, async () => {
        const { held, local, storage, auth } = tab(new HeldFetch());
        await signed(held, auth, change.from, change.fromId);
        const before = [storage.getItem('access_token'), local.getItem('access_token'), auth.getSnapshot().account?.id];
        const gate = installLock();
        try {
            const release = await gate.acquire();
            const screen = new AbortController();
            const running = change.start(auth, screen.signal);
            await held.reply(change.path, { token: 'switched' }, 200, change.from);
            await held.reply('/auth/refresh', { token: 'switched' }, 200, 'switched');
            await held.reply('/accounts', { id: 'other', membershipState: 2 }, 200, 'switched');
            await expect.poll(() => gate.waiting(), `${change.name} never waited for the session lock`).toBe(1);
            screen.abort();
            const settled = await Promise.race([
                running.then(() => 'resolved', (error: Error) => error.name),
                new Promise(resolve => setTimeout(() => resolve('pending'), 400))
            ]);
            expect(settled, `${change.name} stayed queued while the lock was held`).toBe('AbortError');
            expect(gate.waiting(), `${change.name} still queued after abort`).toBe(0);
            release();
            expect([storage.getItem('access_token'), local.getItem('access_token'), auth.getSnapshot().account?.id], `${change.name} changed the session`).toEqual(before);
        } finally {
            gate.restore();
        }
    });
}

test('a background refresh that expires while waiting for the session lock does not publish, and the next turn proceeds', async () => {
    const { held, storage, auth } = tab(new HeldFetch());
    storage.setItem('access_token', 'old');
    const seen: Array<string | null> = [];
    auth.subscribe(() => seen.push(auth.getSnapshot().account?.id ?? null));
    const gate = installLock();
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
        const release = await gate.acquire();
        const refresh = auth.refresh();
        await held.reply('/auth/refresh', { token: 'renewed' }, 200, 'old');
        await held.reply('/accounts', { id: 'renewed-user', membershipState: 2 }, 200, 'renewed');
        await expect.poll(() => gate.waiting(), 'the refresh never waited for the session lock').toBe(1);
        expect(bounds, 'the refresh did not arm the 20 second bound').toHaveLength(1);
        bounds[0]();
        const settled = await Promise.race([
            refresh.then(() => 'settled', (error: Error) => error.name),
            new Promise(resolve => setTimeout(() => resolve('pending'), 400))
        ]);
        expect(settled, 'the expired refresh stayed queued on the lock').toBe('settled');
        release();
        expect(seen, 'the expired refresh published an account').not.toContain('renewed-user');
        expect(storage.getItem('access_token'), 'the expired refresh stored a token').toBe('old');
        const login = auth.login('a@example.com', 'secret', false);
        await held.reply('/auth/login', { token: 'next' });
        await held.reply('/auth/refresh', { token: 'next' }, 200, 'next');
        await held.reply('/accounts', { id: 'next-user', membershipState: 2 }, 200, 'next');
        await login;
        expect(auth.getSnapshot().account).toEqual({ id: 'next-user', membershipState: 2 });
        expect(storage.getItem('access_token')).toBe('next');
    } finally {
        globalThis.setTimeout = real;
        gate.restore();
    }
});
