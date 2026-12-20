import { test, expect } from '@playwright/test';
import { ApiClient, loadConfig } from '../src/core/api';
import { Auth } from '../src/core/auth';
import { getPasskeyAssertion } from '../src/core/passkey';
import { Session } from '../src/core/session';
import { createCore } from '../src/core/core';
import { FakeConnection, FetchDouble, MemoryStorage } from './core-double';

function setup() {
    const fetch = new FetchDouble();
    const local = new MemoryStorage();
    const sessionStorage = new MemoryStorage();
    const session = new Session(sessionStorage, local);
    const api = new ApiClient('https://api.example', () => session.token, fetch.fetch);
    return { fetch, local, sessionStorage, session, api, auth: new Auth(api, session) };
}
function token(payload: object): string { return `x.${btoa(JSON.stringify(payload)).replace(/=/g, '')}.x`; }

test('loads runtime config without cache and validates it', async () => {
    const fetch = new FetchDouble();
    fetch.respond({ apiUrl: 'https://api.example/' });
    expect(await loadConfig(fetch.fetch)).toEqual({ apiUrl: 'https://api.example' });
    expect(fetch.calls).toEqual([{ url: '/settings.json', init: { cache: 'no-store' } }]);
    fetch.respond({});
    await expect(loadConfig(fetch.fetch)).rejects.toThrow('Runtime config must contain apiUrl');
});

test('JSON client attaches auth and preserves API and network error shape', async () => {
    const { fetch, session, api } = setup();
    session.set('abc');
    fetch.respond({ value: 4 });
    expect(await api.request('POST', '/things', { value: 3 })).toEqual({ value: 4 });
    expect(fetch.calls[0]).toEqual({ url: 'https://api.example/things', init: { method: 'POST', headers: { Authorization: 'Bearer abc', 'Content-Type': 'application/json' }, body: '{"value":3}' } });
    fetch.respond({ error: 'bad', statusCode: 422, detailCode: 7, validation: { reports: [] } }, 422);
    await expect(api.request('GET', '/things')).rejects.toEqual({ error: 'bad', statusCode: 422, detailCode: 7, validation: { reports: [] } });
    fetch.responses.push(new Error('offline'));
    await expect(api.request('GET', '/things')).rejects.toEqual({ error: 'Network error - unable to reach the server', statusCode: 0, detailCode: 0, validation: { reports: [] } });
});

test('unauthorized requests revoke session and preserve the destination', async () => {
    const fetch = new FetchDouble();
    const local = new MemoryStorage();
    const session = new MemoryStorage();
    const destinations: string[] = [];
    let forbidden = 0;
    local.setItem('access_token', 'abc');
    fetch.respond({ apiUrl: 'https://api.example' });
    fetch.respond({ token: 'refreshed' });
    fetch.respond({ id: 'user-1', membershipState: 2 });
    const connection = new FakeConnection();
    const endpoints: string[] = [];
    const core = await createCore({ local, session, fetch: fetch.fetch, currentUrl: () => '/profile?x=1', navigate: path => destinations.push(path), forbidden: () => { forbidden++; }, connection: (url, endpoint) => { endpoints.push(`${url}/hub/${endpoint}`); return connection; } });
    expect(endpoints).toEqual(['https://api.example/hub/account?userId=user-1']);
    expect(core.auth.getSnapshot().permissions).toEqual(['MEMBER']);
    fetch.respond({ error: 'expired', statusCode: 401 }, 401);
    await expect(core.api.request('GET', '/accounts')).rejects.toEqual({ error: 'expired', statusCode: 401 });
    expect(destinations).toEqual(['/login']);
    expect(local.getItem('auth_redirect_url')).toBe('/profile?x=1');
    expect(session.getItem('access_token')).toBeNull();
    expect(local.getItem('access_token')).toBeNull();
    expect(connection.stopped).toBe(1);
    expect(core.auth.getSnapshot().permissions).toEqual(['UNLOGGED']);
    fetch.respond({ error: 'forbidden', statusCode: 403 }, 403);
    await expect(core.api.request('GET', '/restricted')).rejects.toEqual({ error: 'forbidden', statusCode: 403 });
    expect(forbidden).toBe(1);
    await core.dispose();
});

test('a failed sign-in does not revoke an already signed-out session', async () => {
    const fetch = new FetchDouble();
    const local = new MemoryStorage();
    const session = new MemoryStorage();
    const destinations: string[] = [];
    fetch.respond({ apiUrl: 'https://api.example' });
    const core = await createCore({ local, session, fetch: fetch.fetch, currentUrl: () => '/login', navigate: path => destinations.push(path), forbidden: () => {} });
    fetch.respond({ error: 'Invalid credentials', statusCode: 401 }, 401);
    await expect(core.auth.login('a@example.com', 'bad', false)).rejects.toEqual({ error: 'Invalid credentials', statusCode: 401 });
    expect(destinations).toEqual([]);
    expect(local.getItem('auth_redirect_url')).toBeNull();
    expect(core.auth.getSnapshot().permissions).toEqual(['UNLOGGED']);
    await core.dispose();
});

test('login, refresh, permissions, impersonation and logout use Angular storage and requests', async () => {
    const { fetch, local, sessionStorage, auth } = setup();
    fetch.respond({ token: 'login-token' });
    fetch.respond({ token: 'login-token' });
    fetch.respond({ id: 'user-1', membershipState: 1 });
    await auth.login('a@example.com', 'secret', true);
    expect(fetch.calls[0]).toEqual({ url: 'https://api.example/auth/login', init: { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"email":"a@example.com","password":"secret"}' } });
    expect(local.getItem('access_token')).toBe('login-token');
    expect(sessionStorage.getItem('access_token')).toBe('login-token');
    fetch.calls.splice(1, 2);
    const refreshed = token({ 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role': ['COMMAND', 'RECRUITER'], impersonator: 'admin' });
    fetch.respond({ token: refreshed });
    fetch.respond({ id: 'user-1', membershipState: 2 });
    await auth.refresh();
    expect(fetch.calls[1]).toEqual({ url: 'https://api.example/auth/refresh', init: { method: 'GET', headers: { Authorization: 'Bearer login-token' } } });
    expect(fetch.calls[2]).toEqual({ url: 'https://api.example/accounts', init: { method: 'GET', headers: { Authorization: `Bearer ${refreshed}` } } });
    expect(local.getItem('access_token')).toBe(refreshed);
    expect(auth.getSnapshot()).toEqual({ account: { id: 'user-1', membershipState: 2 }, permissions: ['MEMBER', 'COMMAND', 'SERVERS', 'ACTIVITY', 'RECRUITER', 'DISCHARGES'], impersonated: true });
    fetch.respond({ token: 'other' });
    fetch.respond({ token: 'other' });
    fetch.respond({ id: 'user-2', membershipState: 2 });
    await auth.impersonate('user-2');
    expect(fetch.calls[3]).toEqual({ url: 'https://api.example/auth/impersonate?accountId=user-2', init: { method: 'GET', headers: { Authorization: `Bearer ${refreshed}` } } });
    expect(local.getItem('access_token')).toBe('other');
    auth.logout();
    expect([local.getItem('access_token'), sessionStorage.getItem('access_token')]).toEqual([null, null]);
    expect(auth.getSnapshot()).toEqual({ account: null, permissions: ['UNLOGGED'], impersonated: false });
});

test('refresh restores persistent token and keeps it on network failure', async () => {
    const { fetch, auth, local, sessionStorage } = setup();
    local.setItem('access_token', 'persisted');
    fetch.responses.push(new Error('offline'));
    await auth.refresh();
    expect(fetch.calls).toEqual([{ url: 'https://api.example/auth/refresh', init: { method: 'GET', headers: { Authorization: 'Bearer persisted' } } }]);
    expect(sessionStorage.getItem('access_token')).toBeNull();
    expect(local.getItem('access_token')).toBe('persisted');
    expect(auth.getSnapshot()).toEqual({ account: null, permissions: ['UNLOGGED'], impersonated: false });
});

test('logout prevents an in-flight refresh from restoring a session', async () => {
    const local = new MemoryStorage();
    const storage = new MemoryStorage();
    const session = new Session(storage, local);
    session.set('old');
    let resolve!: (response: Response) => void;
    const fetcher = (() => new Promise<Response>(done => { resolve = done; })) as typeof fetch;
    const auth = new Auth(new ApiClient('https://api.example', () => session.token, fetcher), session);
    const pending = auth.refresh();
    auth.logout();
    resolve(new Response(JSON.stringify({ token: 'new' })));
    await pending;
    expect(storage.getItem('access_token')).toBeNull();
    expect(auth.getSnapshot()).toEqual({ account: null, permissions: ['UNLOGGED'], impersonated: false });
});

test('passkey assertion and login send exact WebAuthn response', async () => {
    const { fetch, api, auth, sessionStorage, local } = setup();
    fetch.respond({ flowId: 'flow', options: { challenge: 'AQI', allowCredentials: [{ type: 'public-key', id: 'Aw' }] } });
    let received: CredentialRequestOptions | undefined;
    const credentials = { get: async (options: CredentialRequestOptions) => {
        received = options;
        return { id: 'id', rawId: new Uint8Array([4]).buffer, type: 'public-key', response: { clientDataJSON: new Uint8Array([5]).buffer, authenticatorData: new Uint8Array([6]).buffer, signature: new Uint8Array([7]).buffer, userHandle: null }, getClientExtensionResults: () => ({}) };
    } } as unknown as CredentialsContainer;
    const assertion = await getPasskeyAssertion(api, credentials);
    expect(fetch.calls[0]).toEqual({ url: 'https://api.example/auth/passkey/options', init: { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' } });
    expect([...new Uint8Array(received!.publicKey!.challenge as ArrayBuffer)]).toEqual([1, 2]);
    expect(assertion).toEqual({ flowId: 'flow', credential: { id: 'id', rawId: 'BA', type: 'public-key', response: { clientDataJSON: 'BQ', authenticatorData: 'Bg', signature: 'Bw', userHandle: null }, clientExtensionResults: {} } });
    fetch.respond({ token: 'passkey-token' });
    fetch.respond({ token: 'passkey-token' });
    fetch.respond({ id: 'user-1', membershipState: 1 });
    await auth.loginWithPasskey(assertion, false);
    expect(fetch.calls[1]).toEqual({ url: 'https://api.example/auth/passkey', init: { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(assertion) } });
    expect(sessionStorage.getItem('access_token')).toBe('passkey-token');
    expect(local.getItem('access_token')).toBeNull();
});

test('impersonate resolves only after the snapshot no longer holds ADMIN', async () => {
    const local = new MemoryStorage();
    const storage = new MemoryStorage();
    const session = new Session(storage, local);
    const role = 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role';
    const adminToken = token({ [role]: ['ADMIN'] });
    session.set(adminToken);
    local.setItem('access_token', adminToken);
    const queued: { url: string; resolve: (response: Response) => void }[] = [];
    const fetcher = ((input: RequestInfo | URL) => new Promise<Response>(resolve => { queued.push({ url: String(input), resolve }); })) as typeof fetch;
    const auth = new Auth(new ApiClient('https://api.example', () => session.token, fetcher), session);
    const boot = auth.refresh();
    await expect.poll(() => queued.length).toBe(1);
    queued[0].resolve(new Response(JSON.stringify({ token: adminToken })));
    await expect.poll(() => queued.length).toBe(2);
    queued[1].resolve(new Response(JSON.stringify({ id: 'admin-1', membershipState: 2 })));
    await boot;
    expect(auth.getSnapshot().permissions).toContain('ADMIN');
    let settled = false;
    const memberToken = token({ [role]: ['MEMBER'] });
    const pending = auth.impersonate('user-2').then(() => { settled = true; });
    await expect.poll(() => queued.length).toBe(3);
    expect(queued[2].url).toContain('/auth/impersonate?accountId=user-2');
    expect(settled).toBe(false);
    queued[2].resolve(new Response(JSON.stringify({ token: memberToken })));
    await expect.poll(() => queued.length).toBe(4);
    expect(queued[3].url).toContain('/auth/refresh');
    expect(settled).toBe(false);
    expect(auth.getSnapshot().permissions).toContain('ADMIN');
    queued[3].resolve(new Response(JSON.stringify({ token: memberToken })));
    await expect.poll(() => queued.length).toBe(5);
    expect(queued[4].url).toContain('/accounts');
    expect(settled).toBe(false);
    queued[4].resolve(new Response(JSON.stringify({ id: 'user-2', membershipState: 2 })));
    await pending;
    expect(settled).toBe(true);
    expect(auth.getSnapshot().permissions).not.toContain('ADMIN');
});

test('FormData uploads and blob downloads keep custom headers, omit JSON content type and trigger auth callbacks', async () => {
    const fetch = new FetchDouble();
    const session = new Session(new MemoryStorage(), new MemoryStorage());
    session.set('abc');
    let unauthorized = 0;
    let forbidden = 0;
    const api = new ApiClient('https://api.example', () => session.token, fetch.fetch, () => { unauthorized++; }, () => { forbidden++; });
    const form = new FormData();
    form.append('file', new Blob(['data']), 'a.pbo');
    fetch.respond({ ok: true });
    expect(await api.request('POST', '/missions/upload', form, { headers: { 'Hub-Connection-Id': 'hub-1' } })).toEqual({ ok: true });
    expect(fetch.calls[0].init?.headers).toEqual({ Authorization: 'Bearer abc', 'Hub-Connection-Id': 'hub-1' });
    expect(fetch.calls[0].init?.body).toBe(form);
    fetch.responses.push(new Response('hello', { status: 200 }));
    expect(await (await api.requestBlob('GET', '/missions/a/download', { headers: { 'Hub-Connection-Id': 'hub-2' } })).text()).toBe('hello');
    expect(fetch.calls[1].init?.headers).toEqual({ Authorization: 'Bearer abc', 'Hub-Connection-Id': 'hub-2' });
    fetch.respond({ error: 'expired', statusCode: 401 }, 401);
    await expect(api.requestBlob('GET', '/missions/a/download')).rejects.toMatchObject({ statusCode: 401 });
    expect(unauthorized).toBe(1);
    fetch.respond({ error: 'denied', statusCode: 403 }, 403);
    await expect(api.request('POST', '/missions/upload', form)).rejects.toMatchObject({ statusCode: 403 });
    expect(forbidden).toBe(1);
});
