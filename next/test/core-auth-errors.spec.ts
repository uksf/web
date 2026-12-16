import { test, expect } from '@playwright/test';
import { createCore } from '../src/core/core';
import { FakeConnection, MemoryStorage } from './core-double';
import { HeldFetch, roleToken } from './core-held-fetch';

const same = roleToken(['ADMIN']);

async function boot(url: { current: string }) {
    const held = new HeldFetch();
    const local = new MemoryStorage();
    const storage = new MemoryStorage();
    storage.setItem('access_token', same);
    const destinations: string[] = [];
    const denials: string[] = [];
    const booting = createCore({
        local, session: storage, fetch: held.fetch, currentUrl: () => url.current, navigate: path => destinations.push(path),
        forbidden: () => denials.push(url.current), connection: () => new FakeConnection()
    });
    await held.reply('/settings.json', { apiUrl: 'https://api.example' });
    await held.reply('/auth/refresh', { token: same });
    await held.reply('/accounts', { id: 'admin-1', membershipState: 2 });
    return { held, storage, destinations, denials, core: await booting };
}

const failure = (status: number) => new Response(JSON.stringify({ error: 'no', statusCode: status }), { status });

for (const status of [401, 403]) {
    test(`a ${status} held across logout and a sign-in that returns the same token leaves the new session alone`, async () => {
        const url = { current: '/admin/tools' };
        const { held, storage, destinations, denials, core } = await boot(url);
        const stale = core.api.request('GET', '/held');
        const entry = await held.next('/held', same);
        core.auth.logout();
        const login = core.auth.login('a@example.com', 'secret', false);
        await held.reply('/auth/login', { token: same });
        await held.reply('/auth/refresh', { token: same }, 200, same);
        await held.reply('/accounts', { id: 'admin-1', membershipState: 2 }, 200, same);
        await login;
        entry.resolve(failure(status));
        await expect(stale).rejects.toMatchObject({ statusCode: status });
        expect([storage.getItem('access_token'), url.current, destinations, denials]).toEqual([same, '/admin/tools', [], []]);
        expect(core.auth.getSnapshot().account).toEqual({ id: 'admin-1', membershipState: 2 });
        await core.dispose();
    });
}

test('a 403 for the previous document does not deny the document opened since on the same page', async () => {
    const url = { current: '/information/docs?document=1' };
    const { held, denials, core } = await boot(url);
    const stale = core.api.request('GET', '/docs/1');
    const entry = await held.next('/docs/1');
    url.current = '/information/docs?document=2';
    entry.resolve(failure(403));
    await expect(stale).rejects.toMatchObject({ statusCode: 403 });
    expect(denials).toEqual([]);
    const current = core.api.request('GET', '/docs/2');
    (await held.next('/docs/2')).resolve(failure(403));
    await expect(current).rejects.toMatchObject({ statusCode: 403 });
    expect(denials).toEqual(['/information/docs?document=2']);
    await core.dispose();
});

test('a 401 for the current session signs out and keeps the return path', async () => {
    const url = { current: '/admin/tools?tab=2' };
    const { held, storage, destinations, core } = await boot(url);
    const current = core.api.request('GET', '/now');
    (await held.next('/now', same)).resolve(failure(401));
    await expect(current).rejects.toMatchObject({ statusCode: 401 });
    expect([storage.getItem('access_token'), destinations, core.auth.getSnapshot().account]).toEqual([null, ['/login'], null]);
    await core.dispose();
});

test('a 401 sent with the old bearer after impersonate starts leaves the new session, and a current 403 denies once', async () => {
    const viewed = roleToken(['MEMBER'], { impersonator: 'admin-1' });
    const url = { current: '/admin/tools' };
    const { held, storage, destinations, denials, core } = await boot(url);
    const start = core.auth.impersonate('user-2');
    const obtain = await held.next('/auth/impersonate?accountId=user-2');
    const stale = core.api.request('GET', '/held');
    const entry = await held.next('/held', same);
    obtain.resolve(new Response(JSON.stringify({ token: viewed }), { status: 200 }));
    await held.reply('/auth/refresh', { token: viewed }, 200, viewed);
    await held.reply('/accounts', { id: 'user-2', membershipState: 2 }, 200, viewed);
    await start;
    entry.resolve(failure(401));
    await expect(stale).rejects.toMatchObject({ statusCode: 401 });
    expect([storage.getItem('access_token'), url.current, destinations, denials]).toEqual([viewed, '/admin/tools', [], []]);
    const current = core.api.request('GET', '/now');
    (await held.next('/now', viewed)).resolve(failure(403));
    await expect(current).rejects.toMatchObject({ statusCode: 403 });
    expect(denials).toEqual(['/admin/tools']);
    await core.dispose();
});
