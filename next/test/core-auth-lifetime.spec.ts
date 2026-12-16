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
    local.setItem('access_owner', 'bob-owner');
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
    expect([alice.storage.getItem('access_token'), local.getItem('access_token'), local.getItem('access_owner')]).toEqual([null, 'bob', 'bob-owner']);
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
        local.setItem('access_owner', 'bob-owner');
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
        expect([storage.getItem('access_token'), local.getItem('access_token'), local.getItem('access_owner')]).toEqual(['new-2', 'bob', 'bob-owner']);
        expect(held.pending.map(entry => entry.auth)).toEqual([]);
    });
}

class RacingStorage extends MemoryStorage {
    plant: (() => void) | null = null;
    private planting = false;
    override setItem(key: string, value: string): void {
        if (!this.planting && key === 'access_token' && this.plant) {
            const plant = this.plant;
            this.plant = null;
            this.planting = true;
            try { plant(); } finally { this.planting = false; }
        }
        super.setItem(key, value);
    }
}

async function signedPair(token: string, id: string) {
    const held = new HeldFetch();
    const local = new RacingStorage();
    const first = tab(held, local);
    const login = first.auth.login('admin@example.com', 'secret', true);
    await held.reply('/auth/login', { token });
    await load(held, login, token, token, id);
    const second = tab(held, local);
    await load(held, second.auth.refresh(), token, token, id);
    return { held, local, first, second };
}

const switches = [
    { name: 'impersonation', committed: viewed, committedId: 'user-2', stale: 'stale-admin', staleId: 'admin-1' },
    { name: 'stopping impersonation', committed: admin, committedId: 'admin-1', stale: 'stale-viewed', staleId: 'user-2' }
];

for (const change of switches) {
    test(`a sibling that has passed its owner check cannot replace the token committed by ${change.name}`, async () => {
        const { held, local, first, second } = await signedPair(admin, 'admin-1');
        if (change.name === 'stopping impersonation') {
            const switched = first.auth.impersonate('user-2');
            await held.reply('/auth/impersonate?accountId=user-2', { token: viewed }, 200, admin);
            await load(held, switched, viewed, viewed, 'user-2');
        }
        const sibling = change.name === 'stopping impersonation' ? tab(held, local) : second;
        if (change.name === 'stopping impersonation') await load(held, sibling.auth.refresh(), viewed, viewed, 'user-2');
        const from = change.name === 'stopping impersonation' ? viewed : admin;
        const owner = local.getItem('access_owner') ?? '';
        const revision = JSON.parse(local.getItem('access_session') ?? '{}').revision as string;
        const refresh = sibling.auth.refresh();
        const old = await held.next('/auth/refresh', from);
        local.plant = () => { first.session.advance(change.committed, { token: from, persistent: true, owner, revision }); };
        old.resolve(new Response(JSON.stringify({ token: change.stale })));
        await held.reply('/accounts', { id: change.staleId, membershipState: 2 }, 200, change.stale);
        await refresh;
        const fresh = tab(held, local);
        void fresh.auth.refresh();
        const adopted = await Promise.race([
            held.next('/auth/refresh').then(entry => entry.auth),
            new Promise<string>(resolve => setTimeout(() => resolve('none'), 400))
        ]);
        expect([local.getItem('access_token'), adopted]).toEqual([change.committed, `Bearer ${change.committed}`]);
    });
}
