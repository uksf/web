import { test, expect } from '@playwright/test';
import { Hub, retryPolicy } from '../src/core/hub';
import { permissionsFor } from '../src/core/permissions';
import { routeRedirect, takeRedirect } from '../src/core/routes';
import { samplePath } from '../src/app/route-paths';
import { everyPath, registeredPaths } from './route-inventory';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { apiQueryOptions } from '../src/app/query';
import type { ApiClient } from '../src/core/api';
import { FakeConnection, MemoryStorage } from './core-double';

test('route rules preserve login redirects and permission fallbacks', () => {
    const storage = new MemoryStorage();
    expect(routeRedirect('/operations/servers?tab=1', ['UNLOGGED'], storage)).toBe('/login');
    expect(takeRedirect(storage)).toBe('/operations/servers?tab=1');
    expect(takeRedirect(storage)).toBeNull();
    expect(routeRedirect('/operations/servers', ['MEMBER'], storage)).toBe('/operations/aar');
    expect(routeRedirect('/operations/servers', ['MEMBER', 'SERVERS'], storage)).toBeNull();
    expect(routeRedirect('/login', ['MEMBER'], storage)).toBe('/home');
    expect(routeRedirect('/modpack', ['UNCONFIRMED'], storage)).toBe('/home');
    expect(routeRedirect('/modpack/releases', ['CONFIRMED'], storage)).toBe('/home');
    expect(routeRedirect('/personnel/roster', ['CONFIRMED'], storage)).toBeNull();
});

test('membership states do not grant member roles to nonmembers', () => {
    expect(permissionsFor(0, null)).toEqual(['UNCONFIRMED']);
    expect(permissionsFor(1, null)).toEqual(['CONFIRMED']);
    expect(permissionsFor(3, null)).toEqual(['UNCONFIRMED']);
    expect(permissionsFor(2, null)).toEqual(['MEMBER']);
});

test('hub retries a failed start and restarts after close', async () => {
    const connection = new FakeConnection();
    connection.start = async () => {
        connection.started++;
        if (connection.started === 1) throw new Error('offline');
    };
    const hub = new Hub(connection);
    await hub.connected;
    expect(connection.started).toBe(2);
    let reconnects = 0;
    hub.onReconnect(() => { reconnects++; });
    connection.close();
    await new Promise(resolve => setTimeout(resolve, 5100));
    expect(connection.started).toBe(3);
    expect(reconnects).toBe(1);
    await hub.disconnect();
    expect(connection.stopped).toBe(1);
});

test('hub relays events, reconnects, lets consumers resubscribe, and stops', async () => {
    const connection = new FakeConnection();
    const hub = new Hub(connection);
    await hub.connected;
    expect(connection.started).toBe(1);
    let value = '';
    const handler = (...args: unknown[]) => { value = String(args[0]); };
    hub.on('ReceiveLogAppend', handler);
    connection.handlers.get('ReceiveLogAppend')?.('hello');
    expect(value).toBe('hello');
    hub.onReconnect(() => { void hub.invoke('SubscribeToLog', 'server', 'Server'); });
    connection.reconnect();
    expect(connection.invocations).toEqual([['SubscribeToLog', 'server', 'Server']]);
    expect(await hub.invoke('UnsubscribeFromLog', 'server', 'Server')).toBe('ok');
    hub.off('ReceiveLogAppend', handler);
    expect(connection.handlers.has('ReceiveLogAppend')).toBe(false);
    await hub.disconnect();
    expect(connection.stopped).toBe(1);
    await expect(hub.invoke('x')).rejects.toThrow('Connection is disconnected');
    expect([0, 1, 2, 3, 4, 5, 6, 7, 99].map(previousRetryCount => retryPolicy.nextRetryDelayInMilliseconds({ previousRetryCount, elapsedMilliseconds: 0, retryReason: new Error('x') }))).toEqual([0, 1000, 2000, 5000, 5000, 10000, 10000, 30000, 30000]);
});

test('a hub whose first start failed resolves and resynchronises consumers once on recovery', async () => {
    const connection = new FakeConnection();
    connection.start = async () => {
        connection.started++;
        if (connection.started === 1) throw new Error('offline');
    };
    const hub = new Hub(connection);
    let resyncs = 0;
    hub.onReconnect(() => { resyncs++; });
    await hub.connected;
    expect([connection.started, resyncs]).toEqual([2, 1]);
    await hub.disconnect();
});

test('personnel alone can open discharges and members without a role cannot', () => {
    const personnel = `x.${btoa(JSON.stringify({ 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role': ['MEMBER', 'PERSONNEL'] })).replace(/=/g, '')}.x`;
    const storage = new MemoryStorage();
    expect(permissionsFor(2, personnel)).toEqual(['MEMBER', 'PERSONNEL', 'DISCHARGES']);
    expect(routeRedirect('/personnel/discharges', permissionsFor(2, personnel), storage)).toBeNull();
    expect(routeRedirect('/personnel/discharges', permissionsFor(2, null), storage)).toBe('/home');
});

const stored = (value: string) => {
    const storage = new MemoryStorage();
    storage.setItem('auth_redirect_url', value);
    return [takeRedirect(storage), storage.getItem('auth_redirect_url')];
};

for (const [name, value] of [
    ['slash, tab, slash', '/\t/evil.example/x'],
    ['slash, newline, slash', '/\n/evil.example/x'],
    ['slash, backslash', '/\\evil.example/x'],
    ['two slashes', '//evil.example/x'],
    ['an absolute URL', 'https://evil.example/x'],
    ['a script URL', 'javascript:alert(1)']
]) {
    test(`a stored return path of ${name} is consumed and rejected`, () => {
        expect(stored(value)).toEqual([null, null]);
    });
}

test('a stored deep link keeps its query and fragment', () => {
    expect(stored('/information/docs?folder=1&document=2#top')).toEqual(['/information/docs?folder=1&document=2#top', null]);
});

test('the audit inventory is generated from every registered page', async ({ page }) => {
    await page.goto('/__states');
    const registered = await page.evaluate(async () => {
        const source = '/src/app/section-routes.ts';
        const { sectionRoutes } = await import(source) as { sectionRoutes: [string, unknown][] };
        return sectionRoutes.map(([path]) => path);
    });
    expect(registeredPaths().sort()).toEqual([...registered].sort());
    const inventory = everyPath();
    expect(registered.filter(path => !inventory.includes(samplePath(path)))).toEqual([]);
    expect(inventory).toEqual(expect.arrayContaining([
        '/command/requests/history',
        '/operations/campaigns/sample-campaignid/operations/sample-operationid/missions/new',
        '/operations/campaigns/sample-campaignid/operations/sample-operationid/missions/sample-missionid/edit'
    ]));
});

test('an API query without a path never requests, even when refetched or enabled by its caller', async () => {
    const requested: string[] = [];
    const api = { request: async (_method: string, path: string) => { requested.push(String(path)); return []; } } as unknown as ApiClient;
    const client = new QueryClient();
    for (const options of [{}, { enabled: true }]) {
        const observer = new QueryObserver(client, apiQueryOptions(api, null, options));
        const stop = observer.subscribe(() => {});
        await observer.refetch();
        stop();
    }
    const observer = new QueryObserver(client, apiQueryOptions(api, '/things'));
    const stop = observer.subscribe(() => {});
    await observer.refetch();
    stop();
    expect(requested).toEqual(['/things']);
});
