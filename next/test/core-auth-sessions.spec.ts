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

async function twoTabs(temporaryToken: string, temporaryId: string) {
    const held = new HeldFetch();
    const local = new MemoryStorage();
    const temporary = tab(held, local);
    const login = temporary.auth.login('a@example.com', 'secret', false);
    await held.reply('/auth/login', { token: temporaryToken });
    await load(held, login, temporaryToken, temporaryToken, temporaryId);
    const persistent = tab(held, local);
    const persisted = persistent.auth.login('b@example.com', 'secret', true);
    await held.reply('/auth/login', { token: 'opted-in' });
    await load(held, persisted, 'opted-in', 'opted-in', 'user-b');
    return { held, local, temporary };
}

async function newTabRestores(held: HeldFetch, local: MemoryStorage) {
    const fresh = tab(held, local);
    const boot = fresh.auth.refresh();
    await load(held, boot, 'opted-in', 'opted-in-2', 'user-b');
    expect(fresh.auth.getSnapshot().account).toEqual({ id: 'user-b', membershipState: 2 });
    expect([fresh.storage.getItem('access_token'), local.getItem('access_token')]).toEqual(['opted-in-2', 'opted-in-2']);
}

test('a temporary tab refreshing leaves the shared token of an opted-in tab alone', async () => {
    const { held, local, temporary } = await twoTabs('temporary', 'user-a');
    await load(held, temporary.auth.refresh(), 'temporary', 'temporary-2', 'user-a');
    expect([temporary.storage.getItem('access_token'), local.getItem('access_token')]).toEqual(['temporary-2', 'opted-in']);
    await newTabRestores(held, local);
});

test('a temporary tab impersonating never writes the shared token', async () => {
    const { held, local, temporary } = await twoTabs(admin, 'admin-1');
    const start = temporary.auth.impersonate('user-2');
    await held.reply('/auth/impersonate?accountId=user-2', { token: viewed });
    await load(held, start, viewed, viewed, 'user-2');
    expect([temporary.storage.getItem('access_token'), local.getItem('access_token')]).toEqual([viewed, 'opted-in']);
    await newTabRestores(held, local);
});

test('a temporary tab stopping impersonation or signing out never deletes the shared token', async () => {
    const { held, local, temporary } = await twoTabs(viewed, 'user-2');
    const stop = temporary.auth.stopImpersonating();
    await held.reply('/auth/impersonate/stop', { token: admin });
    await load(held, stop, admin, admin, 'admin-1');
    expect([temporary.storage.getItem('access_token'), local.getItem('access_token')]).toEqual([admin, 'opted-in']);
    temporary.auth.logout();
    expect([temporary.storage.getItem('access_token'), local.getItem('access_token')]).toEqual([null, 'opted-in']);
    await newTabRestores(held, local);
});

test('an opted-in tab signing out removes only the shared token it wrote', async () => {
    const held = new HeldFetch();
    const local = new MemoryStorage();
    const first = tab(held, local);
    const login = first.auth.login('a@example.com', 'secret', true);
    await held.reply('/auth/login', { token: 'first' });
    await load(held, login, 'first', 'first', 'user-a');
    local.setItem('access_token', 'second');
    local.setItem('access_owner', 'other-tab');
    first.auth.logout();
    expect(local.getItem('access_token')).toBe('second');
});

test('an account update during a refresh queues exactly one trailing refresh that removes the revoked permission', async () => {
    const held = new HeldFetch();
    const { auth } = tab(held, new MemoryStorage());
    const command = roleToken(['COMMAND']);
    const login = auth.login('a@example.com', 'secret', false);
    await held.reply('/auth/login', { token: command });
    await load(held, login, command, command, 'user-a');
    const running = auth.refresh();
    const old = await held.next('/auth/refresh', command);
    const burst = [auth.refresh(), auth.refresh(), auth.refresh()];
    old.resolve(new Response(JSON.stringify({ token: command })));
    await held.reply('/accounts', { id: 'user-a', membershipState: 2 }, 200, command);
    await running;
    expect(auth.getSnapshot().permissions).toContain('COMMAND');
    await load(held, Promise.all(burst).then(() => undefined), command, roleToken([]), 'user-a');
    expect(auth.getSnapshot().permissions).toEqual(['MEMBER']);
    expect(held.pending.map(entry => entry.url)).toEqual([]);
});

test('a trailing refresh queued before logout never restores the session', async () => {
    const held = new HeldFetch();
    const { auth, storage } = tab(held, new MemoryStorage());
    const login = auth.login('a@example.com', 'secret', false);
    await held.reply('/auth/login', { token: 'member' });
    await load(held, login, 'member', 'member', 'user-a');
    const running = auth.refresh();
    const old = await held.next('/auth/refresh', 'member');
    const trailing = auth.refresh();
    auth.logout();
    old.resolve(new Response(JSON.stringify({ token: 'member' })));
    await Promise.all([running, trailing]);
    expect(held.pending.map(entry => entry.url)).toEqual([]);
    expect([auth.getSnapshot().account, storage.getItem('access_token')]).toEqual([null, null]);
});

test('a trailing refresh queued before logout does not adopt another remembered account', async () => {
    const held = new HeldFetch();
    const local = new MemoryStorage();
    local.setItem('access_token', 'bob');
    local.setItem('access_owner', 'bob-owner');
    const alice = tab(held, local);
    const login = alice.auth.login('alice@example.com', 'secret', false);
    await held.reply('/auth/login', { token: 'alice' });
    await load(held, login, 'alice', 'alice', 'alice');
    const running = alice.auth.refresh();
    const old = await held.next('/auth/refresh', 'alice');
    const trailing = alice.auth.refresh();
    alice.auth.logout();
    old.resolve(new Response(JSON.stringify({ token: 'alice' })));
    const settled = await Promise.race([Promise.all([running, trailing]).then(() => 'settled', (error: Error) => error.name), new Promise(resolve => setTimeout(() => resolve('pending'), 1000))]);
    expect([settled, alice.auth.getSnapshot().account, alice.storage.getItem('access_token'), local.getItem('access_token'), held.pending.map(entry => entry.auth)]).toEqual(['settled', null, null, 'bob', []]);
});

async function remembered(token: string, id: string) {
    const held = new HeldFetch();
    const local = new MemoryStorage();
    const first = tab(held, local);
    const login = first.auth.login('admin@example.com', 'secret', true);
    await held.reply('/auth/login', { token });
    await load(held, login, token, token, id);
    return { held, local, first };
}

async function adopted(held: HeldFetch, local: MemoryStorage, token: string, id: string) {
    const second = tab(held, local);
    await load(held, second.auth.refresh(), token, token, id);
    expect(second.storage.getItem('access_owner')).toBe(local.getItem('access_owner'));
    return second;
}

async function releaseSibling(held: HeldFetch, refresh: Promise<void>, old: { resolve: (response: Response) => void }, stale: string, staleId: string) {
    old.resolve(new Response(JSON.stringify({ token: stale })));
    await held.reply('/accounts', { id: staleId, membershipState: 2 }, 200, stale);
    await refresh;
}

test('a held sibling refresh cannot restore the admin account after impersonation commits', async () => {
    const { held, local, first } = await remembered(admin, 'admin-1');
    const second = await adopted(held, local, admin, 'admin-1');
    const refresh = second.auth.refresh();
    const old = await held.next('/auth/refresh', admin);
    const switched = first.auth.impersonate('user-2');
    await held.reply('/auth/impersonate?accountId=user-2', { token: viewed }, 200, admin);
    await load(held, switched, viewed, viewed, 'user-2');
    await releaseSibling(held, refresh, old, admin, 'admin-1');
    const fresh = await adopted(held, local, viewed, 'user-2');
    expect(fresh.auth.getSnapshot()).toEqual({ account: { id: 'user-2', membershipState: 2 }, permissions: ['MEMBER'], impersonated: true });
    expect(local.getItem('access_token')).toBe(viewed);
});

test('a held sibling refresh cannot restore the viewed account after stop commits', async () => {
    const { held, local, first } = await remembered(admin, 'admin-1');
    const switched = first.auth.impersonate('user-2');
    await held.reply('/auth/impersonate?accountId=user-2', { token: viewed }, 200, admin);
    await load(held, switched, viewed, viewed, 'user-2');
    const second = await adopted(held, local, viewed, 'user-2');
    const refresh = second.auth.refresh();
    const old = await held.next('/auth/refresh', viewed);
    const stopped = first.auth.stopImpersonating();
    await held.reply('/auth/impersonate/stop', { token: admin }, 200, viewed);
    await load(held, stopped, admin, admin, 'admin-1');
    await releaseSibling(held, refresh, old, viewed, 'user-2');
    const fresh = await adopted(held, local, admin, 'admin-1');
    expect(fresh.auth.getSnapshot()).toEqual({ account: { id: 'admin-1', membershipState: 2 }, permissions: ['MEMBER', 'ADMIN'], impersonated: false });
    expect(local.getItem('access_token')).toBe(admin);
});

test('a failed credential submission answered after a newer sign-in leaves the newer session', async () => {
    const held = new HeldFetch();
    const { auth, storage } = tab(held, new MemoryStorage());
    const failed = auth.login('a@example.com', 'wrong', false);
    void failed.catch(() => undefined);
    const rejected = await held.next('/auth/login');
    const newer = auth.loginWithPasskey({ flowId: 'flow', credential: { id: 'key' } }, false);
    await held.reply('/auth/passkey', { token: 'newer' });
    await load(held, newer, 'newer', 'newer', 'user-b');
    rejected.resolve(new Response(JSON.stringify({ error: 'Invalid credentials', statusCode: 401 }), { status: 401 }));
    const settled = await Promise.race([failed.then(() => 'resolved', () => 'rejected'), new Promise(resolve => setTimeout(() => resolve('pending'), 100))]);
    expect([settled, storage.getItem('access_token'), auth.getSnapshot().account]).toEqual(['rejected', 'newer', { id: 'user-b', membershipState: 2 }]);
});

test('a later refresh and logout leave another tab’s newer owner, and a legacy pair restores nothing', async () => {
    const held = new HeldFetch();
    const local = new MemoryStorage();
    const jwt = 'same-jwt';
    const first = tab(held, local);
    const loginA = first.auth.login('a@example.com', 'secret', true);
    await held.reply('/auth/login', { token: jwt });
    await load(held, loginA, jwt, jwt, 'user-a');
    const second = tab(held, local);
    const loginB = second.auth.login('b@example.com', 'secret', true);
    await held.reply('/auth/login', { token: jwt });
    await load(held, loginB, jwt, jwt, 'user-b');
    const ownerB = local.getItem('access_owner');
    expect(ownerB).toBeTruthy();
    expect(ownerB).not.toBe(first.storage.getItem('access_owner'));
    const refreshA = first.auth.refresh();
    await load(held, refreshA, jwt, 'refreshed-a', 'user-a');
    expect([local.getItem('access_token'), local.getItem('access_owner')]).toEqual([jwt, ownerB]);
    first.auth.logout();
    expect([local.getItem('access_token'), local.getItem('access_owner')]).toEqual([jwt, ownerB]);
    const fresh = tab(held, local);
    const boot = fresh.auth.refresh();
    await load(held, boot, jwt, 'restored', 'user-b');
    expect(fresh.auth.getSnapshot().account).toEqual({ id: 'user-b', membershipState: 2 });
    expect(local.getItem('access_token')).toBe('restored');

    const legacyLocal = new MemoryStorage();
    const legacySession = new MemoryStorage();
    legacyLocal.setItem('access_token', 'old');
    legacySession.setItem('access_token', 'old');
    const legacy = new Session(legacySession, legacyLocal);
    const legacyAuth = new Auth(new ApiClient('https://api.example', () => legacy.token, held.fetch), legacy);
    const legacyRefresh = legacyAuth.refresh();
    await load(held, legacyRefresh, 'old', 'old-2', 'user-old');
    legacyAuth.logout();
    expect(legacyLocal.getItem('access_token')).toBeNull();
    const third = tab(held, legacyLocal);
    const thirdBoot = third.auth.refresh();
    await expect.poll(() => held.pending.map(entry => entry.url)).toEqual([]);
    await thirdBoot;
    expect(third.auth.getSnapshot().account).toBeNull();
});
