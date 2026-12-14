import { useEffect, useState } from 'react';
import type { Hub } from '../../../core/hub';
import { useCore } from '../../core-context';
import { useHub } from '../../hubs';
import { useApiQuery, useSetApiData } from '../../query';
import type { GameServersUpdate, GameServerUpdate, Mission } from './servers-model';

export const serversPath = '/gameservers';
export const disabledPath = '/gameservers/disabled';

export function useServersData() {
    const servers = useApiQuery<GameServersUpdate>(serversPath, { staleTime: 0 });
    const disabled = useApiQuery<boolean>(disabledPath, { staleTime: 0 });
    const set = useSetApiData();
    const update = (change: (current: GameServersUpdate) => GameServersUpdate) => set<GameServersUpdate | undefined>(serversPath, current => current ? change(current) : current);
    const refetch = () => { void servers.refetch(); void disabled.refetch(); };
    useHub('servers', {
        ReceiveDisabledState: state => set<boolean>(disabledPath, () => state === true),
        ReceiveServersUpdate: next => set<GameServersUpdate>(serversPath, () => next as GameServersUpdate),
        ReceiveServerUpdate: next => {
            const { server, instanceCount } = next as GameServerUpdate;
            update(current => ({ ...current, instanceCount, servers: current.servers.map(item => item.id === server.id ? server : item) }));
        },
        ReceiveInstanceCount: count => update(current => ({ ...current, instanceCount: Number(count) })),
        ReceiveMissionsUpdate: missions => update(current => ({ ...current, missions: missions as Mission[] }))
    }, refetch);
    return { servers, disabled, refetch, update };
}

export function useAcquiredHub(endpoint: string): Hub | null {
    const { hubs } = useCore();
    const [hub, setHub] = useState<Hub | null>(null);
    useEffect(() => {
        const { hub: held, release } = hubs.acquire(endpoint);
        setHub(held);
        return () => { setHub(null); release(); };
    }, [endpoint, hubs]);
    return hub;
}

export function useNow(): number {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const timer = window.setInterval(() => setNow(Date.now()), 1000);
        return () => window.clearInterval(timer);
    }, []);
    return now;
}

function connectionState(hub: Hub | null): string {
    if (!hub) return 'Connected';
    const connection = hub.connection;
    return 'state' in connection ? String(connection.state) : 'Connected';
}

export function useLiveState(now: number): { stoppedAt: number | null; reconnect: () => void } {
    const hub = useAcquiredHub('servers');
    const [downSince, setDownSince] = useState<number | null>(null);
    const state = connectionState(hub);
    useEffect(() => {
        if (state === 'Connected') setDownSince(null);
        else setDownSince(current => current ?? now);
    }, [state, now]);
    const reconnect = () => {
        if (!hub) return;
        const connection = hub.connection;
        if (state === 'Disconnected') void connection.start().catch(() => undefined);
    };
    return { stoppedAt: downSince !== null && now - downSince >= 3000 ? downSince : null, reconnect };
}
