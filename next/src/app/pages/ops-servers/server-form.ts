import { useLayoutEffect, useRef, useState } from 'react';
import { useCore } from '../../core-context';
import { isApiError, useApiQuery } from '../../query';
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

const apiIntMax = 2_147_483_647;

function apiPortOf(value: string): number | undefined {
    const trimmed = value.trim();
    if (!/^\d+$/.test(trimmed)) return undefined;
    const port = Number(trimmed);
    return port <= apiIntMax ? port : undefined;
}

export type ServerSettings = { name: string; hostName: string; port: number; apiPort: number; numberHeadlessClients: number; profileName: string; password: string; adminPassword: string; environment: number; serverOption: number };

export function settingsOf(draft: ServerDraft, original?: GameServer): ServerSettings | undefined {
    const apiPort = apiPortOf(draft.apiPort);
    if (apiPort === undefined) return undefined;
    const option = draft.runAlone ? serverOption.runAlone : original?.serverOption === serverOption.dcg ? serverOption.dcg : serverOption.none;
    return { name: draft.name.trim(), hostName: draft.hostName.trim(), port: Number(draft.port), apiPort, numberHeadlessClients: draft.numberHeadlessClients, profileName: draft.profileName.trim(), password: draft.password, adminPassword: draft.adminPassword, environment: draft.environment, serverOption: option };
}

export const settingsChanged = (settings: ServerSettings | undefined, baseline: ServerDraft, server: GameServer) => JSON.stringify(settings) !== JSON.stringify(settingsOf(baseline, server));

export function modsBody(server: GameServer, mods: ServerMod[], loads: Record<string, ModLoad>) {
    return { ...server, mods: mods.filter(mod => loads[mod.path] === 'all'), serverMods: mods.filter(mod => loads[mod.path] === 'server') };
}

const required: [keyof ServerDraft, string][] = [['name', 'Name is required'], ['hostName', 'Server display name is required'], ['port', 'Port is required'], ['apiPort', 'API port is required'], ['profileName', 'Profile name is required'], ['password', 'Server password is required'], ['adminPassword', 'Admin password is required']];

export function missingFields(draft: ServerDraft, settings: ServerSettings | undefined, admin: boolean): Partial<Record<keyof ServerDraft, string>> {
    const problems: Partial<Record<keyof ServerDraft, string>> = Object.fromEntries(required.filter(([key]) => (admin || (key !== 'password' && key !== 'adminPassword')) && !String(draft[key]).trim()).map(([key, message]) => [key, message]));
    if (draft.apiPort.trim() && !settings) problems.apiPort = `API port must be ${apiIntMax} or less`;
    return problems;
}

export function useTaken(value: string, original: string | undefined, server: GameServer | undefined, query = value.trim()): { taken: boolean; fault: string; pending: boolean } {
    const { api } = useCore();
    const name = query.trim();
    const active = !!value.trim() && !!name && name !== (original ?? '');
    const context = `${value}\0${original ?? ''}`;
    const seen = useRef(context);
    const attempt = useRef(0);
    if (seen.current !== context) {
        seen.current = context;
        attempt.current += 1;
    }
    const id = attempt.current;
    const [result, setResult] = useState<{ id: number; taken: boolean; fault: string } | null>(null);
    useLayoutEffect(() => {
        if (!active) return;
        const controller = new AbortController();
        let live = true;
        const params = new URLSearchParams({ name });
        if (server?.id) params.set('id', server.id);
        const path = `/gameservers/available?${params}`;
        const timer = window.setTimeout(() => {
            void api.request<boolean>('GET', path, undefined, { signal: controller.signal }).then(
                taken => { if (live) setResult({ id, taken: taken === true, fault: '' }); },
                (error: unknown) => {
                    if (!live || controller.signal.aborted) return;
                    setResult({ id, taken: false, fault: isApiError(error) && error.error ? error.error : 'Could not check availability. Try again.' });
                }
            );
        }, 200);
        return () => { live = false; controller.abort(); window.clearTimeout(timer); };
    }, [active, api, id, name, server?.id]);
    if (!active) return { taken: false, fault: '', pending: false };
    if (!result || result.id !== id) return { taken: false, fault: '', pending: true };
    return { taken: result.taken, fault: result.fault, pending: false };
}

export function useAvailableMods(server: GameServer | undefined) {
    return useApiQuery<ServerMod[]>(server ? `/gameservers/${encodeURIComponent(server.id)}/mods` : null, { staleTime: 0 });
}
