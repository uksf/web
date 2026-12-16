import { useEffect, useRef, useState } from 'react';
import { useApiQuery } from '../../query';
import type { ModLoad } from './editor-fields';
import { serverOption, type GameServer, type ServerMod } from './servers-model';

export type ServerDraft = { name: string; hostName: string; port: string; apiPort: string; numberHeadlessClients: number; profileName: string; password: string; adminPassword: string; environment: number; runAlone: boolean };

export const headlessCounts = [1, 2, 3] as const;

export const blankDraft: ServerDraft = { name: '', hostName: '', port: '', apiPort: '', numberHeadlessClients: 1, profileName: '', password: '', adminPassword: '', environment: 0, runAlone: false };

export function draftOf(server: GameServer): ServerDraft {
    return { name: server.name, hostName: server.hostName ?? '', port: String(server.port ?? ''), apiPort: String(server.apiPort ?? ''), numberHeadlessClients: server.numberHeadlessClients, profileName: server.profileName ?? '', password: '', adminPassword: '', environment: server.environment, runAlone: server.serverOption === serverOption.runAlone };
}

export function loadsOf(server: GameServer): Record<string, ModLoad> {
    return Object.fromEntries([...server.mods.map(mod => [mod.path, 'all'] as const), ...server.serverMods.map(mod => [mod.path, 'server'] as const)]);
}

export function settingsBody(draft: ServerDraft, original?: GameServer) {
    const option = draft.runAlone ? serverOption.runAlone : original?.serverOption === serverOption.dcg ? serverOption.dcg : serverOption.none;
    return { name: draft.name.trim(), hostName: draft.hostName.trim(), port: Number(draft.port), apiPort: Number(draft.apiPort), numberHeadlessClients: draft.numberHeadlessClients, profileName: draft.profileName.trim(), password: draft.password, adminPassword: draft.adminPassword, environment: draft.environment, serverOption: option };
}

export const settingsChanged = (draft: ServerDraft, baseline: ServerDraft, server: GameServer) => JSON.stringify(settingsBody(draft, server)) !== JSON.stringify(settingsBody(baseline, server));

export function modsBody(server: GameServer, mods: ServerMod[], loads: Record<string, ModLoad>) {
    return { ...server, mods: mods.filter(mod => loads[mod.path] === 'all'), serverMods: mods.filter(mod => loads[mod.path] === 'server') };
}

const required: [keyof ServerDraft, string][] = [['name', 'Name is required'], ['hostName', 'Server display name is required'], ['port', 'Port is required'], ['apiPort', 'API port is required'], ['profileName', 'Profile name is required'], ['password', 'Server password is required'], ['adminPassword', 'Admin password is required']];

export function missingFields(draft: ServerDraft, settings = true): Partial<Record<keyof ServerDraft, string>> {
    return Object.fromEntries(required.filter(([key]) => (settings || (key !== 'password' && key !== 'adminPassword')) && !String(draft[key]).trim()).map(([key, message]) => [key, message]));
}

export function useTaken(value: string, original: string | undefined, server: GameServer | undefined): { taken: boolean; fault: string; pending: boolean } {
    const [path, setPath] = useState<string | null>(null);
    const [repeat, setRepeat] = useState(0);
    const [ready, setReady] = useState(0);
    const committed = useRef<string | null>(null);
    const name = value.trim();
    const params = new URLSearchParams({ name });
    if (server?.id) params.set('id', server.id);
    const expected = name && name !== original ? `/gameservers/available?${params}` : null;
    useEffect(() => {
        const name = value.trim();
        if (!name || name === original) {
            committed.current = null;
            setPath(null);
            return;
        }
        const params = new URLSearchParams({ name });
        if (server?.id) params.set('id', server.id);
        const next = `/gameservers/available?${params}`;
        const timer = window.setTimeout(() => {
            const same = committed.current === next;
            committed.current = next;
            setPath(next);
            setRepeat(current => same ? current + 1 : 0);
        }, 200);
        return () => window.clearTimeout(timer);
    }, [value, original, server?.id]);
    const check = useApiQuery<boolean>(path, { staleTime: 0 });
    const refetch = useRef(check.refetch);
    refetch.current = check.refetch;
    useEffect(() => {
        if (repeat === 0 || !path) return;
        let live = true;
        const current = repeat;
        void refetch.current().finally(() => { if (live) setReady(current); });
        return () => { live = false; };
    }, [repeat, path]);
    const current = expected !== null && path === expected && (repeat === 0 || ready === repeat);
    const fault = current && check.isError ? (check.error?.error || 'Could not check availability. Try again.') : '';
    return { taken: current && check.data === true, fault, pending: expected !== null && (!current || check.isPending || check.isFetching) };
}

export function useAvailableMods(server: GameServer | undefined) {
    return useApiQuery<ServerMod[]>(server ? `/gameservers/${encodeURIComponent(server.id)}/mods` : null, { staleTime: 0 });
}
