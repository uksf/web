import { test, expect } from '@playwright/test';
import { QueryClient } from '@tanstack/react-query';
import { HubRegistry } from '../src/app/hubs';
import { evictOnIdentityChange } from '../src/app/query';
import { Hub } from '../src/core/hub';
import { ApiClient } from '../src/core/api';
import { Auth } from '../src/core/auth';
import { createCore } from '../src/core/core';
import { Session } from '../src/core/session';
import { FakeConnection, MemoryStorage } from './core-double';
import { HeldFetch, roleToken } from './core-held-fetch';

const admin = roleToken(['ADMIN']);
const admin2 = roleToken(['ADMIN'], { v: 2 });
const viewed = roleToken(['MEMBER'], { impersonator: 'admin-1' });
const viewed2 = roleToken(['MEMBER'], { impersonator: 'admin-1', v: 2 });

function setup(token: string | null, persistent: boolean) {
    const held = new HeldFetch();
    const local = new MemoryStorage();
    const storage = new MemoryStorage();
    const session = new Session(storage, local);
    if (token) storage.setItem('access_token', token);
    if (token && persistent) local.setItem('access_token', token);
    const auth = new Auth(new ApiClient('https://api.example', () => session.token, held.fetch), session);
    return { held, local, storage, session, auth };
}

async function signedIn(held: HeldFetch, auth: Auth, token: string, id: string) {
    const boot = auth.refresh();
    await held.reply('/auth/refresh', { token }, 200, token);
    await held.reply('/accounts', { id, membershipState: 2 }, 200, token);
    await boot;
}

const switches = [
    { name: 'impersonating', from: admin, fromId: 'admin-1', stale: admin2, to: viewed, toId: 'user-2', switchPath: '/auth/impersonate?accountId=user-2' },
    { name: 'stopping impersonation', from: viewed, fromId: 'user-2', stale: viewed2, to: admin, toId: 'admin-1', switchPath: '/auth/impersonate/stop' }
];
for (const { name, from, fromId, stale, to, toId, switchPath } of switches) {
    test(`a refresh started before ${name} cannot overwrite the new identity`, async () => {
        const { held, auth, session } = setup(from, true);
        await signedIn(held, auth, from, fromId);
        const background = auth.refresh();
        const oldRefresh = await held.next('/auth/refresh', from);
        const switched = name === 'impersonating' ? auth.impersonate('user-2') : auth.stopImpersonating();
        await held.reply(switchPath, { token: to }, 200, from);
        oldRefresh.resolve(new Response(JSON.stringify({ token: stale })));
        await held.reply('/auth/refresh', { token: to }, 200, to);
        await held.reply('/accounts', { id: toId, membershipState: 2 }, 200, to);
        await switched;
        await background;
        expect(held.pending.map(entry => entry.url)).toEqual([]);
        expect(session.token).toBe(to);
        expect(auth.getSnapshot().account).toEqual({ id: toId, membershipState: 2 });
    });
}

test('signing in after logout loads the new account rather than the logged-out refresh', async () => {
    const { held, auth, session } = setup('old', false);
    const background = auth.refresh();
    const oldRefresh = await held.next('/auth/refresh', 'old');
    auth.logout();
    const login = auth.login('b@example.com', 'secret', false);
    await held.reply('/auth/login', { token: 'new' });
    await login;
    const next = auth.refresh();
    oldRefresh.resolve(new Response(JSON.stringify({ token: 'old-2' })));
    await held.reply('/auth/refresh', { token: 'new' }, 200, 'new');
    await held.reply('/accounts', { id: 'user-b', membershipState: 1 }, 200, 'new');
    await Promise.all([next, background]);
    expect(session.token).toBe('new');
    expect(auth.getSnapshot()).toEqual({ account: { id: 'user-b', membershipState: 1 }, permissions: ['CONFIRMED'], impersonated: false });
});

test('a temporary sign-in replaces an earlier persistent session', async () => {
    const { held, auth, local, storage } = setup(null, false);
    local.setItem('access_token', 'old-persistent');
    const login = auth.login('b@example.com', 'secret', false);
    await held.reply('/auth/login', { token: 'temporary' });
    await login;
    expect(local.getItem('access_token')).toBeNull();
    const refresh = auth.refresh();
    await held.reply('/auth/refresh', { token: 'temporary' }, 200, 'temporary');
    await held.reply('/accounts', { id: 'user-b', membershipState: 1 }, 200, 'temporary');
    await refresh;
    expect([storage.getItem('access_token'), local.getItem('access_token')]).toEqual(['temporary', null]);
    expect(auth.getSnapshot().account).toEqual({ id: 'user-b', membershipState: 1 });
});

test('impersonating from a temporary admin session never persists a token', async () => {
    const { held, auth, local, session } = setup(admin, false);
    await signedIn(held, auth, admin, 'admin-1');
    const start = auth.impersonate('user-2');
    await held.reply('/auth/impersonate?accountId=user-2', { token: viewed });
    await held.reply('/auth/refresh', { token: viewed }, 200, viewed);
    await held.reply('/accounts', { id: 'user-2', membershipState: 2 });
    await start;
    expect([session.token, local.getItem('access_token')]).toEqual([viewed, null]);
    const stop = auth.stopImpersonating();
    await held.reply('/auth/impersonate/stop', { token: admin });
    await held.reply('/auth/refresh', { token: admin }, 200, admin);
    await held.reply('/accounts', { id: 'admin-1', membershipState: 2 });
    await stop;
    expect([session.token, local.getItem('access_token')]).toEqual([admin, null]);
});

const accountFailures = [
    { name: 'the account request fails', fail: (held: HeldFetch) => held.reply('/accounts', { error: 'boom', statusCode: 500 }, 500), statusCode: 500 },
    { name: 'the refresh loses connectivity', fail: async (held: HeldFetch) => (await held.next('/auth/refresh')).reject(new Error('offline')), statusCode: 0 }
];
for (const { name, fail, statusCode } of accountFailures) {
    test(`loading the signed-in account rejects when ${name}`, async () => {
        const { held, auth } = setup(null, false);
        const login = auth.login('b@example.com', 'secret', false);
        await held.reply('/auth/login', { token: 'issued' });
        await login;
        const loaded = auth.loadAccount();
        if (statusCode === 500) await held.reply('/auth/refresh', { token: 'issued' });
        await fail(held);
        await expect(loaded).rejects.toMatchObject({ statusCode });
        expect(auth.getSnapshot().permissions).toEqual(['UNLOGGED']);
    });

    test(`impersonation rejects when ${name}`, async () => {
        const { held, auth } = setup(admin, false);
        await signedIn(held, auth, admin, 'admin-1');
        const start = auth.impersonate('user-2');
        await held.reply('/auth/impersonate?accountId=user-2', { token: viewed });
        if (statusCode === 500) await held.reply('/auth/refresh', { token: viewed });
        await fail(held);
        await expect(start).rejects.toMatchObject({ statusCode });
    });
}

test('a delayed 401 or 403 from an earlier identity leaves the current session and page alone', async () => {
    const held = new HeldFetch();
    const local = new MemoryStorage();
    const storage = new MemoryStorage();
    storage.setItem('access_token', admin);
    const destinations: string[] = [];
    let forbidden = 0;
    let url = '/admin/tools';
    const booting = createCore({ local, session: storage, fetch: held.fetch, currentUrl: () => url, navigate: path => destinations.push(path), forbidden: () => { forbidden++; }, connection: () => new FakeConnection() });
    await held.reply('/settings.json', { apiUrl: 'https://api.example' });
    await held.reply('/auth/refresh', { token: admin });
    await held.reply('/accounts', { id: 'admin-1', membershipState: 2 });
    const core = await booting;
    const unauthorized = core.api.request('GET', '/one');
    const denied = core.api.request('GET', '/two');
    const first = await held.next('/one');
    const second = await held.next('/two');
    const start = core.auth.impersonate('user-2');
    await held.reply('/auth/impersonate?accountId=user-2', { token: viewed });
    await held.reply('/auth/refresh', { token: viewed });
    await held.reply('/accounts', { id: 'user-2', membershipState: 2 });
    await start;
    first.resolve(new Response(JSON.stringify({ error: 'expired', statusCode: 401 }), { status: 401 }));
    second.resolve(new Response(JSON.stringify({ error: 'forbidden', statusCode: 403 }), { status: 403 }));
    await expect(unauthorized).rejects.toMatchObject({ statusCode: 401 });
    await expect(denied).rejects.toMatchObject({ statusCode: 403 });
    expect([destinations, forbidden, storage.getItem('access_token')]).toEqual([[], 0, viewed]);
    expect(core.auth.getSnapshot().account).toEqual({ id: 'user-2', membershipState: 2 });
    const moved = core.api.request('GET', '/three');
    url = '/home';
    (await held.next('/three')).resolve(new Response(JSON.stringify({ error: 'forbidden', statusCode: 403 }), { status: 403 }));
    await expect(moved).rejects.toMatchObject({ statusCode: 403 });
    expect(forbidden).toBe(0);
    const here = core.api.request('GET', '/four');
    (await held.next('/four')).resolve(new Response(JSON.stringify({ error: 'forbidden', statusCode: 403 }), { status: 403 }));
    await expect(here).rejects.toMatchObject({ statusCode: 403 });
    expect(forbidden).toBe(1);
    await core.dispose();
});

test('losing a permission clears cached data and switching account drops hub connections', async () => {
    const { held, auth } = setup('command', false);
    const client = new QueryClient();
    const connections: FakeConnection[] = [];
    const hubs = new HubRegistry(() => { const connection = new FakeConnection(); connections.push(connection); return new Hub(connection); });
    evictOnIdentityChange(auth, client, () => hubs.reset());
    const load = async (token: string, id: string) => {
        const refresh = auth.refresh();
        await held.reply('/auth/refresh', { token });
        await held.reply('/accounts', { id, membershipState: 2 });
        await refresh;
    };
    const command = roleToken(['COMMAND']);
    await load(command, 'user-1');
    client.setQueryData(['api', '/command/requests'], ['secret']);
    hubs.acquire('all');
    await load(command, 'user-1');
    expect(client.getQueryData(['api', '/command/requests'])).toEqual(['secret']);
    await load(roleToken([]), 'user-1');
    expect(client.getQueryData(['api', '/command/requests'])).toBeUndefined();
    expect(connections.map(connection => connection.stopped)).toEqual([0]);
    await load(roleToken([]), 'user-2');
    expect(connections.map(connection => connection.stopped)).toEqual([1]);
    expect(hubs.acquire('all').hub.connection).toBe(connections[1]);
});
