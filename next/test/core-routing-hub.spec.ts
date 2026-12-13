import { test, expect } from '@playwright/test';
import { Hub, retryPolicy } from '../src/core/hub';
import { permissionsFor } from '../src/core/permissions';
import { routeRedirect, takeRedirect } from '../src/core/routes';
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
