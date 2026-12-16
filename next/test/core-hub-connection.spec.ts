import { test, expect } from '@playwright/test';
import { Hub } from '../src/core/hub';
import { FakeConnection } from './core-double';

const subscriptions = (connection: FakeConnection) => connection.invocations.filter(([method]) => method === 'SubscribeToLog').length;

function logHub(failFirst: boolean) {
    const connection = new FakeConnection();
    connection.start = async () => {
        connection.started++;
        if (failFirst && connection.started === 1) throw new Error('offline');
    };
    const hub = new Hub(connection);
    let recoveries = 0;
    hub.onReconnect(() => { recoveries++; });
    hub.onConnection(() => void hub.invoke('SubscribeToLog', 'server-1', 'server'));
    return { connection, hub, recoveries: () => recoveries };
}

test('a live log subscribes once on a clean start and once more on each reconnect', async () => {
    const { connection, hub, recoveries } = logHub(false);
    await hub.connected;
    await expect.poll(() => subscriptions(connection)).toBe(1);
    connection.reconnect();
    expect([subscriptions(connection), recoveries()]).toEqual([2, 1]);
    await hub.disconnect();
});

test('a live log subscribes once when the hub recovers from a failed first start, and once more on a later reconnect', async () => {
    const { connection, hub, recoveries } = logHub(true);
    await hub.connected;
    expect([connection.started, subscriptions(connection), recoveries()]).toEqual([2, 1, 1]);
    connection.reconnect();
    expect([subscriptions(connection), recoveries()]).toEqual([2, 2]);
    await hub.disconnect();
});

test('a log that starts watching an open hub subscribes at once', async () => {
    const connection = new FakeConnection();
    const hub = new Hub(connection);
    await hub.connected;
    hub.onConnection(() => void hub.invoke('SubscribeToLog', 'server-1', 'server'));
    expect(subscriptions(connection)).toBe(1);
    await hub.disconnect();
});
