import { useEffect, useState } from 'react';
import { useApiMutation, useApiQuery } from '../../query';
import type { ModLoad } from './editor-fields';
import { serverOption, type GameServer, type ServerMod } from './servers-model';

export type ServerDraft = { name: string; hostName: string; port: string; apiPort: string; numberHeadlessClients: number; profileName: string; password: string; adminPassword: string; environment: number; runAlone: boolean };

export const headlessCounts = [1, 2, 3] as const;

export const blankDraft: ServerDraft = { name: '', hostName: '', port: '', apiPort: '', numberHeadlessClients: 1, profileName: '', password: '', adminPassword: '', environment: 0, runAlone: false };

export function draftOf(server: GameServer): ServerDraft {
    return { name: server.name, hostName: server.hostName ?? '', port: String(server.port ?? ''), apiPort: String(server.apiPort ?? ''), numberHeadlessClients: server.numberHeadlessClients, profileName: server.profileName ?? '', password: server.password ?? '', adminPassword: server.adminPassword ?? '', environment: server.environment, runAlone: server.serverOption === serverOption.runAlone };
}

export function loadsOf(server: GameServer): Record<string, ModLoad> {
    return Object.fromEntries([...server.mods.map(mod => [mod.path, 'all'] as const), ...server.serverMods.map(mod => [mod.path, 'server'] as const)]);
}

export function settingsBody(draft: ServerDraft, original?: GameServer) {
    const option = draft.runAlone ? serverOption.runAlone : original?.serverOption === serverOption.dcg ? serverOption.dcg : serverOption.none;
    return { name: draft.name.trim(), hostName: draft.hostName.trim(), port: Number(draft.port), apiPort: Number(draft.apiPort), numberHeadlessClients: draft.numberHeadlessClients, profileName: draft.profileName.trim(), password: draft.password, adminPassword: draft.adminPassword, environment: draft.environment, serverOption: option };
}

export const settingsChanged = (draft: ServerDraft, server: GameServer) => JSON.stringify(settingsBody(draft, server)) !== JSON.stringify(settingsBody(draftOf(server), server));

export function modsBody(server: GameServer, mods: ServerMod[], loads: Record<string, ModLoad>) {
    return { ...server, mods: mods.filter(mod => loads[mod.path] === 'all'), serverMods: mods.filter(mod => loads[mod.path] === 'server') };
}

const required: [keyof ServerDraft, string][] = [['name', 'Name is required'], ['hostName', 'Server display name is required'], ['port', 'Port is required'], ['apiPort', 'API port is required'], ['profileName', 'Profile name is required'], ['password', 'Server password is required'], ['adminPassword', 'Admin password is required']];

export function missingFields(draft: ServerDraft): Partial<Record<keyof ServerDraft, string>> {
    return Object.fromEntries(required.filter(([key]) => !String(draft[key]).trim()).map(([key, message]) => [key, message]));
}

export function useTaken(value: string, original: string | undefined, server: GameServer | undefined): boolean {
    const check = useApiMutation<object, GameServer | null>('POST', () => `/gameservers/${encodeURIComponent(value.trim())}`);
    const [taken, setTaken] = useState(false);
    useEffect(() => {
        setTaken(false);
        if (!value.trim() || value.trim() === original) return;
        let live = true;
        const timer = window.setTimeout(() => {
            check.mutateAsync(server ?? {}).then(result => { if (live) setTaken(!!result); }).catch(() => undefined);
        }, 200);
        return () => { live = false; window.clearTimeout(timer); };
    }, [value]);
    return taken;
}

export function useAvailableMods(server: GameServer | undefined) {
    return useApiQuery<ServerMod[]>(server ? `/gameservers/${encodeURIComponent(server.id)}/mods` : null, { staleTime: 0 });
}
