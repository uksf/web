import { test, expect } from '@playwright/test';
import { createCore } from '../src/core/core';
import { ApiClient } from '../src/core/api';
import { Auth } from '../src/core/auth';
import { Session } from '../src/core/session';
import { FakeConnection, MemoryStorage } from './core-double';
import { HeldFetch, roleToken } from './core-held-fetch';

const admin = roleToken(['ADMIN']);
const viewed = roleToken(['MEMBER'], { impersonator: 'admin-1' });

class PlantStorage extends MemoryStorage {
    plant: (() => void) | null = null;
    override getItem(key: string): string | null {
        const value = super.getItem(key);
        if (key !== 'access_session' || !this.plant) return value;
        const plant = this.plant;
        this.plant = null;
        plant();
        return value;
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

async function remembered(token: string, id: string, local: MemoryStorage = new MemoryStorage()) {
    const held = new HeldFetch();
    const first = tab(held, local);
    const login = first.auth.login('admin@example.com', 'secret', true);
    await held.reply('/auth/login', { token });
    await load(held, login, token, token, id);
    return { held, local, first };
}

const switches = [
    { name: 'impersonation', committed: viewed, from: admin },
    { name: 'stopping impersonation', committed: admin, from: viewed }
];

for (const change of switches) {
    test(`a stale refresh paused after its owner check cannot replace the record committed by ${change.name}`, async () => {
        const local = new PlantStorage();
        const { held, first } = await remembered(admin, 'admin-1', local);
        if (change.name === 'stopping impersonation') {
            const switched = first.auth.impersonate('user-2');
            await held.reply('/auth/impersonate?accountId=user-2', { token: viewed }, 200, admin);
            await load(held, switched, viewed, viewed, 'user-2');
        }
        const sibling = tab(held, local);
        await load(held, sibling.auth.refresh(), change.from, change.from, change.name === 'stopping impersonation' ? 'user-2' : 'admin-1');
        const owner = local.getItem('access_owner') ?? '';
        const revision = JSON.parse(local.getItem('access_session') ?? '{}').revision as string;
        const refresh = sibling.auth.refresh();
        const old = await held.next('/auth/refresh', change.from);
        local.plant = () => { first.session.advance(change.committed, { token: change.from, persistent: true, owner, revision }); };
        old.resolve(new Response(JSON.stringify({ token: 'stale' })));
        await held.reply('/accounts', { id: 'stale', membershipState: 2 }, 200, 'stale');
        await refresh;
        const fresh = tab(held, local);
        void fresh.auth.refresh();
        const adopted = await Promise.race([
            held.next('/auth/refresh').then(entry => entry.auth),
            new Promise<string>(resolve => setTimeout(() => resolve('none'), 400))
        ]);
        expect([local.getItem('access_token'), adopted], `${change.name} was replaced by the stale refresh`).toEqual([change.committed, `Bearer ${change.committed}`]);
    });
}

function installLock() {
    const previous = globalThis.navigator;
    let held = false;
    let releaseHeld: (() => void) | null = null;
    const waiters: Array<() => void> = [];
    const pump = () => {
        if (held) return;
        const next = waiters.shift();
        if (next) next();
    };
    const locks = {
        request(name: string, optionsOrCallback: unknown, maybeCallback?: unknown): Promise<unknown> {
            if (name !== 'uksf-session') return Promise.resolve();
            const callback = (typeof optionsOrCallback === 'function' ? optionsOrCallback : maybeCallback) as () => unknown;
            const options = typeof optionsOrCallback === 'function' ? {} : (optionsOrCallback as { signal?: AbortSignal } | undefined);
            const signal = options?.signal;
            if (signal?.aborted) return Promise.reject(Object.assign(new Error('The operation was aborted'), { name: 'AbortError' }));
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
                const queue = () => {
                    if (signal?.aborted) {
                        reject(Object.assign(new Error('The operation was aborted'), { name: 'AbortError' }));
                        return;
                    }
                    run();
                };
                if (held) {
                    const drop = () => {
                        const index = waiters.indexOf(queue);
                        if (index < 0) return;
                        waiters.splice(index, 1);
                        reject(Object.assign(new Error('The operation was aborted'), { name: 'AbortError' }));
                    };
                    signal?.addEventListener('abort', drop, { once: true });
                    waiters.push(queue);
                    return;
                }
                run();
            });
        }
    };
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { ...previous, locks } });
    const acquire = () => new Promise<() => void>(resolve => {
        void locks.request('uksf-session', () => new Promise<void>(done => {
            releaseHeld = done;
            resolve(() => { releaseHeld = null; done(); });
        }));
    });
    return {
        acquire,
        restore: () => {
            releaseHeld?.();
            Object.defineProperty(globalThis, 'navigator', { configurable: true, value: previous });
        }
    };
}

test('a remembered logout cannot remove a claim that commits while the session lock is held', async () => {
    const gate = installLock();
    try {
        const { held, local, first } = await remembered(admin, 'admin-1');
        const release = await gate.acquire();
        const before = local.getItem('access_token');
        first.auth.logout();
        expect(local.getItem('access_token'), 'logout removed the shared session outside the lock').toBe(before);
        local.setItem('access_session', JSON.stringify({ token: 'fresh', owner: 'new-owner', revision: 'rev-fresh' }));
        local.setItem('access_token', 'fresh');
        local.setItem('access_owner', 'new-owner');
        release();
        await Promise.resolve();
        const fresh = tab(held, local);
        void fresh.auth.refresh();
        const adopted = await Promise.race([
            held.next('/auth/refresh').then(entry => entry.auth),
            new Promise<string>(resolve => setTimeout(() => resolve('none'), 400))
        ]);
        expect([local.getItem('access_token'), adopted], 'the new claim did not survive logout').toEqual(['fresh', 'Bearer fresh']);
    } finally {
        gate.restore();
    }
});

test('a late 401 from refresh after a sibling renews leaves the renewed bearer for a fresh tab', async () => {
    const { held, local, first } = await remembered(admin, 'admin-1');
    const second = tab(held, local);
    await load(held, second.auth.refresh(), admin, admin, 'admin-1');
    const refresh = second.auth.refresh();
    const old = await held.next('/auth/refresh', admin);
    await load(held, first.auth.refresh(), admin, 'renewed', 'admin-1');
    old.resolve(new Response(JSON.stringify({ error: 'expired', statusCode: 401 }), { status: 401 }));
    await refresh;
    const fresh = tab(held, local);
    void fresh.auth.refresh();
    const adopted = await Promise.race([
        held.next('/auth/refresh').then(entry => entry.auth),
        new Promise<string>(resolve => setTimeout(() => resolve('none'), 400))
    ]);
    expect([local.getItem('access_token'), adopted], 'the renewed bearer was erased by the late refresh 401').toEqual(['renewed', 'Bearer renewed']);
});

test('a late 401 from an ordinary request after a sibling renews leaves the renewed bearer for a fresh tab', async () => {
    const held = new HeldFetch();
    const local = new MemoryStorage();
    const storage = new MemoryStorage();
    const booting = createCore({
        local, session: storage, fetch: held.fetch, currentUrl: () => '/orders', navigate: () => undefined, forbidden: () => undefined, connection: () => new FakeConnection()
    });
    await held.reply('/settings.json', { apiUrl: 'https://api.example' });
    const core = await booting;
    const login = core.auth.login('admin@example.com', 'secret', true);
    await held.reply('/auth/login', { token: admin });
    await load(held, login, admin, admin, 'admin-1');
    const sibling = tab(held, local);
    await load(held, sibling.auth.refresh(), admin, admin, 'admin-1');
    const request = core.api.request('GET', '/orders');
    const pending = await held.next('/orders', admin);
    await load(held, sibling.auth.refresh(), admin, 'renewed', 'admin-1');
    pending.resolve(new Response(JSON.stringify({ error: 'expired', statusCode: 401 }), { status: 401 }));
    await expect(request).rejects.toMatchObject({ statusCode: 401 });
    const fresh = tab(held, local);
    void fresh.auth.refresh();
    const adopted = await Promise.race([
        held.next('/auth/refresh').then(entry => entry.auth),
        new Promise<string>(resolve => setTimeout(() => resolve('none'), 400))
    ]);
    expect([local.getItem('access_token'), adopted], 'the renewed bearer was erased by the late request 401').toEqual(['renewed', 'Bearer renewed']);
    await core.dispose();
});
