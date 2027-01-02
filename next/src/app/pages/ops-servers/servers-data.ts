import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { ApiError } from '../../../core/api';
import type { Hub } from '../../../core/hub';
import { useCore } from '../../core-context';
import { useHub } from '../../hubs';
import { apiKey, useApiQuery, useSetApiData } from '../../query';
import type { GameServersUpdate, GameServerUpdate, Mission } from './servers-model';

export const serversPath = '/gameservers';
export const disabledPath = '/gameservers/disabled';

function useControlDisabled() {
    const { api } = useCore();
    const client = useQueryClient();
    const hubEvents = useRef(0);
    const disabledNow = useRef(client.getQueryData<boolean>(apiKey(disabledPath)) !== false);
    const query = useQuery<boolean, ApiError>({
        queryKey: apiKey(disabledPath),
        staleTime: 0,
        queryFn: async () => {
            const started = hubEvents.current;
            const answer = await api.request<boolean>('GET', disabledPath);
            if (started === hubEvents.current) disabledNow.current = answer !== false;
            return disabledNow.current;
        }
    });
    const receive = (state: unknown) => {
        hubEvents.current += 1;
        disabledNow.current = state === true;
        client.setQueryData<boolean>(apiKey(disabledPath), disabledNow.current);
    };
    return { query, receive, isDisabled: () => disabledNow.current || client.getQueryState(apiKey(disabledPath))?.status === 'error' };
}

export function useServersData() {
    const servers = useApiQuery<GameServersUpdate>(serversPath, { staleTime: 0 });
    const control = useControlDisabled();
    const disabled = control.query;
    const set = useSetApiData();
    const update = (change: (current: GameServersUpdate) => GameServersUpdate) => set<GameServersUpdate | undefined>(serversPath, current => current ? change(current) : current);
    const refetch = () => Promise.all([servers.refetch(), disabled.refetch()]);
    useHub('servers', {
        ReceiveDisabledState: control.receive,
        ReceiveServersUpdate: next => set<GameServersUpdate>(serversPath, () => next as GameServersUpdate),
        ReceiveServerUpdate: next => {
            const { server, instanceCount } = next as GameServerUpdate;
            update(current => ({ ...current, instanceCount, servers: current.servers.map(item => item.id === server.id ? server : item) }));
        },
        ReceiveInstanceCount: count => update(current => ({ ...current, instanceCount: Number(count) })),
        ReceiveMissionsUpdate: missions => update(current => ({ ...current, missions: missions as Mission[] }))
    }, refetch);
    return { servers, disabled, isDisabled: control.isDisabled, refetch, update };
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

export function useLiveState(now: number): { stoppedAt: number | null; reconnect: () => Promise<void> } {
    const hub = useAcquiredHub('servers');
    const [downSince, setDownSince] = useState<number | null>(null);
    const state = connectionState(hub);
    useEffect(() => {
        if (state === 'Connected') setDownSince(null);
        else setDownSince(current => current ?? now);
    }, [state, now]);
    const reconnect = async () => {
        if (hub && state === 'Disconnected') await hub.connection.start().catch(() => undefined);
    };
    return { stoppedAt: downSince !== null && now - downSince >= 3000 ? downSince : null, reconnect };
}
