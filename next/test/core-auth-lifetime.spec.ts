import { test, expect } from '@playwright/test';
import { ApiClient } from '../src/core/api';
import { Auth } from '../src/core/auth';
import { Session } from '../src/core/session';
import { MemoryStorage } from './core-double';
import { HeldFetch, roleToken } from './core-held-fetch';

const admin = roleToken(['ADMIN']);
const viewed = roleToken(['MEMBER'], { impersonator: 'admin-1' });

function tab(held: HeldFetch, local: MemoryStorage) {
    const storage = new MemoryStorage();
    const session = new Session(storage, local);
    return { storage, session, auth: new Auth(new ApiClient('https://api.example', () => session.token, held.fetch), session) };
}

async function load(held: HeldFetch, run: Promise<void>, from: string, to: string, id: string) {
    await held.reply('/auth/refresh', { token: to }, 200, from);
    await held.reply('/accounts', { id, membershipState: 2 }, 200, to);
    await run;
}

function settle(promise: Promise<unknown>) {
    return Promise.race([
        promise.then(() => 'settled', (error: Error) => error.name),
        new Promise(resolve => setTimeout(() => resolve('pending'), 400))
    ]);
}

test('a command-request refresh continuation released after temporary logout does not adopt the remembered account', async () => {
    const held = new HeldFetch();
    const local = new MemoryStorage();
    local.setItem('access_token', 'bob');
    const alice = tab(held, local);
    const login = alice.auth.login('alice@example.com', 'secret', false);
    await held.reply('/auth/login', { token: 'alice' });
    await load(held, login, 'alice', 'alice', 'alice');
    let release = () => undefined;
    const continuation = new Promise<void>(resolve => { release = resolve; });
    const finished = continuation.then(() => alice.auth.refresh());
    alice.auth.logout();
    release();
    await Promise.resolve();
    expect(held.pending.map(entry => `${entry.url} ${entry.auth}`), 'remembered account was requested after logout').toEqual([]);
    expect(await settle(finished)).toBe('settled');
    expect(alice.auth.getSnapshot()).toEqual({ account: null, permissions: ['UNLOGGED'], impersonated: false });
    expect([alice.storage.getItem('access_token'), local.getItem('access_token')]).toEqual([null, 'bob']);
});

const signIns = [
    { name: 'password', path: '/auth/login', start: (auth: Auth) => auth.login('b@example.com', 'secret', false) },
    { name: 'passkey', path: '/auth/passkey', start: (auth: Auth) => auth.loginWithPasskey({ flowId: 'flow', credential: { id: 'key' } }, false) },
    { name: 'password reset', path: '/auth/passwordReset/code-1', start: (auth: Auth) => auth.resetPassword('code-1', 'b@example.com', 'secret', false) }
];

for (const signIn of signIns) {
    test(`a refresh requested during a held ${signIn.name} sign-in after logout runs with the new bearer`, async () => {
        const held = new HeldFetch();
        const local = new MemoryStorage();
        local.setItem('access_token', 'bob');
        const { auth, storage } = tab(held, local);
        const first = auth.login('a@example.com', 'secret', false);
        await held.reply('/auth/login', { token: 'old' });
        await load(held, first, 'old', 'old', 'user-a');
        const running = auth.refresh();
        const old = await held.next('/auth/refresh', 'old');
        const trailing = auth.refresh();
        auth.logout();
        old.resolve(new Response(JSON.stringify({ token: 'old' })));
        await Promise.all([running, trailing]);
        const again = signIn.start(auth);
        const obtain = await held.next(signIn.path);
        const queued = auth.refresh();
        obtain.resolve(new Response(JSON.stringify({ token: 'new' })));
        await held.reply('/auth/refresh', { token: 'new' }, 200, 'new');
        await held.reply('/accounts', { id: 'user-b', membershipState: 2 }, 200, 'new');
        await again;
        const followed = await Promise.race([
            held.next('/auth/refresh', 'new'),
            new Promise<null>(resolve => setTimeout(() => resolve(null), 400))
        ]);
        expect(followed, 'queued refresh did not run with the new bearer').not.toBeNull();
        followed!.resolve(new Response(JSON.stringify({ token: 'new-2' })));
        await held.reply('/accounts', { id: 'user-b', membershipState: 2 }, 200, 'new-2');
        expect(await settle(queued)).toBe('settled');
        expect(auth.getSnapshot().account).toEqual({ id: 'user-b', membershipState: 2 });
        expect([storage.getItem('access_token'), local.getItem('access_token')]).toEqual(['new-2', 'bob']);
        expect(held.pending.map(entry => entry.auth)).toEqual([]);
    });
}
