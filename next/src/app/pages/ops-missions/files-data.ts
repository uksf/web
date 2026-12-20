import { useQueries } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import type { Hub } from '../../../core/hub';
import { useCore } from '../../core-context';
import { apiKey, useApiQuery } from '../../query';
import { saveBlob } from '../ops-servers/transfer';
import { MissionStatus, errorText, useCampaigns, type MissionDto, type MissionFile, type UploadResponse } from './data';
import { missionOpen } from './format';

export type SortField = 'name' | 'date' | 'map';
export type FilesView = { filter: string; archived: boolean; grouped: boolean; sort: SortField; dir: 'asc' | 'desc'; page: number };
export type Usage = { played?: MissionDto; scheduled?: MissionDto };

export const pageSize = 50;

export function readView(params: URLSearchParams): FilesView {
    const sort = params.get('sort');
    return {
        filter: params.get('filter') ?? '',
        archived: params.get('view') === 'archived',
        grouped: params.get('group') === 'map',
        sort: sort === 'name' || sort === 'map' ? sort : 'date',
        dir: params.get('dir') === 'asc' ? 'asc' : 'desc',
        page: Math.max(1, Number(params.get('page')) || 1)
    };
}

export function writeView(view: FilesView): Record<string, string> {
    const out: Record<string, string> = {};
    if (view.filter) out.filter = view.filter;
    if (view.archived) out.view = 'archived';
    if (view.grouped) out.group = 'map';
    if (view.sort !== 'date') out.sort = view.sort;
    if (view.dir !== 'desc') out.dir = view.dir;
    if (view.page > 1) out.page = String(view.page);
    return out;
}

export function sortFiles(files: MissionFile[], sort: SortField, dir: 'asc' | 'desc'): MissionFile[] {
    const text = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' });
    const compare = (a: MissionFile, b: MissionFile) => {
        if (sort === 'name') return text(a.name, b.name);
        if (sort === 'map') return text(a.map, b.map) || text(a.name, b.name);
        return Date.parse(a.lastModified) - Date.parse(b.lastModified);
    };
    return [...files].sort((a, b) => dir === 'asc' ? compare(a, b) : -compare(a, b));
}

export const matches = (filter: string) => (file: MissionFile) => `${file.name} ${file.map}`.toLowerCase().includes(filter.trim().toLowerCase());

export function useFileUsage() {
    const { api } = useCore();
    const campaignQuery = useCampaigns();
    const campaigns = campaignQuery.data ?? [];
    const results = useQueries({ queries: campaigns.map(campaign => {
        const path = `/campaigns/${campaign.id}/missions`;
        return { queryKey: apiKey(path), queryFn: () => api.request<MissionDto[]>('GET', path) };
    }) });
    const usage = new Map<string, Usage>();
    for (const dto of results.flatMap(result => result.data ?? [])) {
        if (!dto.mission.missionName) continue;
        const entry = usage.get(dto.mission.missionName) ?? {};
        const time = Date.parse(dto.mission.scheduledTime);
        if (dto.mission.status === MissionStatus.Complete && (!entry.played || time > Date.parse(entry.played.mission.scheduledTime))) entry.played = dto;
        if (missionOpen(dto.mission) && (!entry.scheduled || time < Date.parse(entry.scheduled.mission.scheduledTime))) entry.scheduled = dto;
        usage.set(dto.mission.missionName, entry);
    }
    return {
        usage,
        failed: campaignQuery.isError || results.some(result => result.isError),
        pending: campaignQuery.isPending || results.some(result => result.isPending),
        retry: () => {
            if (campaignQuery.isError) void campaignQuery.refetch();
            for (const result of results) if (result.isError) void result.refetch();
        }
    };
}

export function useMissionFiles() {
    const active = useApiQuery<MissionFile[]>('/missions');
    const archived = useApiQuery<MissionFile[]>('/missions/archived');
    return { active, archived, reload: () => { void active.refetch(); void archived.refetch(); } };
}

export function useServersHub(onUpdate: (missions: MissionFile[]) => void, onReconnect: () => void) {
    const { hubs } = useCore();
    const hub = useRef<Hub | null>(null);
    const latest = useRef({ onUpdate, onReconnect });
    latest.current = { onUpdate, onReconnect };
    useEffect(() => {
        const held = hubs.acquire('servers');
        hub.current = held.hub;
        const update = (...args: unknown[]) => latest.current.onUpdate(args[0] as MissionFile[]);
        held.hub.on('ReceiveMissionsUpdate', update);
        const stop = held.hub.onReconnect(() => latest.current.onReconnect());
        return () => { held.hub.off('ReceiveMissionsUpdate', update); stop(); held.release(); hub.current = null; };
    }, [hubs]);
    return () => {
        const connection: object | undefined = hub.current?.connection;
        return connection && 'connectionId' in connection && typeof connection.connectionId === 'string' ? connection.connectionId : '';
    };
}

export function useFileRequests(connectionId: () => string) {
    const { api } = useCore();
    const headers = () => ({ 'Hub-Connection-Id': connectionId() });
    const fail = (error: unknown): never => {
        const status = typeof error === 'object' && error !== null && 'statusCode' in error ? error.statusCode : undefined;
        throw new Error(errorText(error, status === 413 ? 'Max size for all selected files is 50MB' : 'The request failed'));
    };
    const call = (method: string, path: string, body?: FormData) => api.request(method, path, body, { headers: headers() }).catch(fail);
    const file = (path: string) => `/missions/${encodeURIComponent(path)}`;
    return {
        upload: async (files: File[]): Promise<UploadResponse> => {
            const form = new FormData();
            for (const item of files) form.append(item.name, item, item.name);
            return api.request<UploadResponse>('POST', '/missions/upload', form, { headers: headers() }).catch(fail);
        },
        archive: (path: string) => call('POST', `${file(path)}/archive`),
        restore: (path: string) => call('POST', `${file(path)}/restore`),
        remove: (path: string) => call('DELETE', file(path)),
        download: async (path: string) => saveBlob(await api.requestBlob('GET', `${file(path)}/download`, { headers: headers() }).catch(fail), path)
    };
}
