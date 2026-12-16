import { test, expect } from '@playwright/test';
import { createCore } from '../src/core/core';
import { ApiClient } from '../src/core/api';
import { Auth } from '../src/core/auth';
import { Session } from '../src/core/session';
import { FakeConnection, MemoryStorage } from './core-double';
import { HeldFetch, roleToken } from './core-held-fetch';

const admin = roleToken(['ADMIN']);
const viewed = roleToken(['MEMBER'], { impersonator: 'admin-1' });

class FinalRead extends MemoryStorage {
    plant: (() => void) | null = null;
    private reads = 0;
    override getItem(key: string): string | null {
        const value = super.getItem(key);
        if (key !== 'access_session' || !this.plant) return value;
        this.reads++;
        if (this.reads < 2) return value;
        const plant = this.plant;
        this.plant = null;
        plant();
        return value;
    }
}

class RemovalBoundary extends MemoryStorage {
    plant: (() => void) | null = null;
    override removeItem(key: string): void {
        if (key === 'access_session' && this.plant) {
            const plant = this.plant;
            this.plant = null;
            plant();
        }
        super.removeItem(key);
    }
}

function tab(held: HeldFetch, local: MemoryStorage) {
    const storage = new MemoryStorage();
    const session = new Session(storage, local);
    const auth = new Auth(new ApiClient('https://api.example', () => session.token, held.fetch), session);
    return { storage, session, auth };
}

async function load(held: HeldFetch, run: Promise<void>, from: string, to: string, id: string) {
    await held.reply('/auth/refresh', { token: to }, 200, from);
    await held.reply('/accounts', { id, membershipState: 2 }, 200, to);
    await run;
}

async function remembered(token: string, id: string, local: MemoryStorage) {
    const held = new HeldFetch();
    const first = tab(held, local);
    const login = first.auth.login('admin@example.com', 'secret', true);
    await held.reply('/auth/login', { token });
    await load(held, login, token, token, id);
    return { held, first };
}

function shared(local: MemoryStorage): { owner: string; revision: string } {
    const parsed = JSON.parse(local.getItem('access_session') ?? '{}') as { owner?: string; revision?: string };
    return { owner: parsed.owner ?? '', revision: parsed.revision ?? '' };
}

async function bearer(held: HeldFetch, local: MemoryStorage): Promise<string> {
    void tab(held, local).auth.refresh();
    return Promise.race([
        held.next('/auth/refresh').then(entry => entry.auth),
        new Promise<string>(resolve => setTimeout(() => resolve('none'), 400))
    ]);
}

const switches = [
    { name: 'impersonation', committed: viewed, from: admin },
    { name: 'stopping impersonation', committed: admin, from: viewed }
];

for (const change of switches) {
    test(`a stale refresh paused after its final revision read cannot replace the bearer committed by ${change.name}`, async () => {
        const local = new FinalRead();
        const { held, first } = await remembered(admin, 'admin-1', local);
        if (change.name === 'stopping impersonation') {
            const switched = first.auth.impersonate('user-2');
            await held.reply('/auth/impersonate?accountId=user-2', { token: viewed }, 200, admin);
            await load(held, switched, viewed, viewed, 'user-2');
        }
        const sibling = tab(held, local);
        await load(held, sibling.auth.refresh(), change.from, change.from, change.name === 'stopping impersonation' ? 'user-2' : 'admin-1');
        const { owner, revision } = shared(local);
        const refresh = sibling.auth.refresh();
        const old = await held.next('/auth/refresh', change.from);
        local.plant = () => { first.session.advance(change.committed, { token: change.from, persistent: true, owner, revision }); };
        old.resolve(new Response(JSON.stringify({ token: 'stale' })));
        await held.reply('/accounts', { id: 'stale', membershipState: 2 }, 200, 'stale');
        await refresh;
        expect([local.getItem('access_token'), await bearer(held, local)], `${change.name} was replaced after the final revision read`).toEqual([change.committed, `Bearer ${change.committed}`]);
    });
}

test('without Web Locks a claim at the removal boundary survives remembered logout', async () => {
    const local = new RemovalBoundary();
    const { held, first } = await remembered(admin, 'admin-1', local);
    local.plant = () => { tab(held, local).session.claim('fresh', true); };
    first.auth.logout();
    expect([local.getItem('access_token'), await bearer(held, local)], 'the new claim did not survive logout').toEqual(['fresh', 'Bearer fresh']);
});

test('a late refresh 401 cannot remove a renewal that lands at the removal boundary', async () => {
    const local = new RemovalBoundary();
    const { held, first } = await remembered(admin, 'admin-1', local);
    const second = tab(held, local);
    await load(held, second.auth.refresh(), admin, admin, 'admin-1');
    const { owner, revision } = shared(local);
    const refresh = second.auth.refresh();
    const old = await held.next('/auth/refresh', admin);
    local.plant = () => { first.session.keep('renewed', { token: admin, persistent: true, owner, revision }); };
    old.resolve(new Response(JSON.stringify({ error: 'expired', statusCode: 401 }), { status: 401 }));
    await refresh;
    expect([local.getItem('access_token'), await bearer(held, local)], 'the renewed bearer was erased by the late refresh 401').toEqual(['renewed', 'Bearer renewed']);
});

test('a late ordinary-request 401 cannot remove a renewal that lands at the removal boundary', async () => {
    const held = new HeldFetch();
    const local = new RemovalBoundary();
    const booting = createCore({
        local, session: new MemoryStorage(), fetch: held.fetch, currentUrl: () => '/orders', navigate: () => undefined, forbidden: () => undefined, connection: () => new FakeConnection()
    });
    await held.reply('/settings.json', { apiUrl: 'https://api.example' });
    const core = await booting;
    const login = core.auth.login('admin@example.com', 'secret', true);
    await held.reply('/auth/login', { token: admin });
    await load(held, login, admin, admin, 'admin-1');
    const { owner, revision } = shared(local);
    const sibling = new Session(new MemoryStorage(), local);
    const request = core.api.request('GET', '/orders');
    const pending = await held.next('/orders', admin);
    local.plant = () => { sibling.keep('renewed', { token: admin, persistent: true, owner, revision }); };
    pending.resolve(new Response(JSON.stringify({ error: 'expired', statusCode: 401 }), { status: 401 }));
    await expect(request).rejects.toMatchObject({ statusCode: 401 });
    expect([local.getItem('access_token'), await bearer(held, local)], 'the renewed bearer was erased by the late request 401').toEqual(['renewed', 'Bearer renewed']);
    await core.dispose();
});

test('temporary logout still leaves another tab’s remembered bearer', async () => {
    const held = new HeldFetch();
    const local = new MemoryStorage();
    const rememberedTab = tab(held, local);
    const login = rememberedTab.auth.login('admin@example.com', 'secret', true);
    await held.reply('/auth/login', { token: admin });
    await load(held, login, admin, admin, 'admin-1');
    const temporary = tab(held, local);
    const guest = temporary.auth.login('a@example.com', 'secret', false);
    await held.reply('/auth/login', { token: 'guest' });
    await load(held, guest, 'guest', 'guest', 'guest-1');
    temporary.auth.logout();
    expect([temporary.storage.getItem('access_token'), local.getItem('access_token')]).toEqual([null, admin]);
});
