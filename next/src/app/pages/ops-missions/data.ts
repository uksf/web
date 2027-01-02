import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useCore } from '../../core-context';
import { useAuthState } from '../../../core/auth-context';
import { useApiQuery } from '../../query';

export const CampaignStatus = { Current: 0, Past: 1, Upcoming: 2 } as const;
export const OperationStatus = { Upcoming: 0, Current: 1, Past: 2 } as const;
export const MissionStatus = { Scheduled: 0, Complete: 1 } as const;
export const IntelScope = { Campaign: 0, Operation: 1, Mission: 2 } as const;
export const FileState = { Missing: 0, Present: 1 } as const;

export type Campaign = { id: string; name: string; summary: string; status: number; start?: string | null; end?: string | null };
export type Operation = { id: string; campaignId: string; title: string; brief: string; status: number };
export type CampaignMission = { id: string; operationId: string; title: string; scheduledTime: string; serverId: string; missionName: string; warno: string; status: number; autoLaunch: boolean; sessionId?: string | null; launchedServerId?: string | null; launchedMission?: string | null; launchedAt?: string | null };
export type MissionDto = { mission: CampaignMission; missionFileState: number; serverName: string };
export type MissionSummary = Omit<MissionDto, 'mission'> & { mission: Omit<CampaignMission, 'warno'> };
export type IntelPage = { id: string; scope: number; ownerId: string; title: string; body: string };
export type MissionFile = { map: string; name: string; path: string; size: number; lastModified: string };
export type ValidationReport = { title: string; detail: string; error: boolean };
export type MissionReport = { mission: string; reports: ValidationReport[] };
export type UploadResponse = { missions: MissionFile[]; missionReports: MissionReport[] };
export type GameServer = { id: string; name: string; serverOption: number };

export type Place = { campaignId: string; operationId?: string; missionId?: string };

export const campaignsPath = '/operations/campaigns';
export const missionSummariesPath = (campaignId: string) => `/campaigns/${campaignId}/missions?summary=true`;
export const campaignPath = (campaignId: string) => `${campaignsPath}/${campaignId}`;
export const operationPath = (campaignId: string, operationId: string) => `${campaignPath(campaignId)}/operations/${operationId}`;
export const missionPath = (campaignId: string, operationId: string, missionId: string) => `${operationPath(campaignId, operationId)}/missions/${missionId}`;

export function placePath({ campaignId, operationId, missionId }: Place): string {
    if (operationId && missionId) return missionPath(campaignId, operationId, missionId);
    if (operationId) return operationPath(campaignId, operationId);
    return campaignPath(campaignId);
}

export function intelOwner(place: Place): { scope: number; ownerId: string } {
    if (place.missionId) return { scope: IntelScope.Mission, ownerId: place.missionId };
    if (place.operationId) return { scope: IntelScope.Operation, ownerId: place.operationId };
    return { scope: IntelScope.Campaign, ownerId: place.campaignId };
}

export const intelListPath = (place: Place) => {
    const { scope, ownerId } = intelOwner(place);
    return `/intelpages?scope=${scope}&ownerId=${ownerId}`;
};

export const useCampaigns = () => useApiQuery<Campaign[]>('/campaigns');
export const useCampaign = (campaignId: string) => useApiQuery<Campaign>(`/campaigns/${campaignId}`);
export const useOperations = (campaignId: string) => useApiQuery<Operation[]>(campaignId ? `/campaigns/${campaignId}/operations` : null);
export const useOperation = (campaignId: string, operationId: string | undefined) => useApiQuery<Operation>(operationId ? `/campaigns/${campaignId}/operations/${operationId}` : null);
export const useCampaignMissions = (campaignId: string) => useApiQuery<MissionSummary[]>(campaignId ? missionSummariesPath(campaignId) : null);
export const useMissions = (campaignId: string, operationId: string | undefined) => useApiQuery<MissionDto[]>(operationId ? `/campaigns/${campaignId}/operations/${operationId}/missions` : null);
export const useMission = (campaignId: string, operationId: string | undefined, missionId: string | undefined) => useApiQuery<MissionDto>(operationId && missionId ? `/campaigns/${campaignId}/operations/${operationId}/missions/${missionId}` : null);
export const useIntel = (place: Place) => useApiQuery<IntelPage[]>(intelOwner(place).ownerId ? intelListPath(place) : null);

function useRefresh() {
    const client = useQueryClient();
    return (refetchType: 'active' | 'none') => client.invalidateQueries({ refetchType, predicate: query => {
        const path = String(query.queryKey[1] ?? '');
        return path.startsWith('/campaigns') || path.startsWith('/intelpages') || path.startsWith('/missions');
    } });
}

export function useCan() {
    const { permissions } = useAuthState();
    return {
        command: permissions.includes('COMMAND'),
        launch: permissions.some(permission => permission === 'NCO' || permission === 'SERVERS' || permission === 'COMMAND'),
        servers: permissions.includes('SERVERS'),
        superadmin: permissions.includes('SUPERADMIN')
    };
}

type Counted = { isSuccess: boolean; isFetching: boolean; refetch: () => unknown };
export const counted = (queries: Counted[]) => queries.every(query => query.isSuccess && !query.isFetching);
export const countFailure = (queries: Counted[], failed: string, also: string) => `${queries.some(query => query.isFetching) ? 'Counting what this deletes' : failed}. This also deletes ${also}.`;
export const recount = (queries: Counted[]) => { for (const query of queries) void query.refetch(); };

export function errorText(error: unknown, fallback: string): string {
    if (typeof error === 'object' && error !== null && 'error' in error && typeof error.error === 'string' && error.error) return error.error;
    return fallback;
}

export function useSend() {
    const { api } = useCore();
    const refresh = useRefresh();
    const [method, setMethod] = useState('');
    const send = async <T = unknown>(method: string, path: string, body?: unknown): Promise<T> => {
        setMethod(method);
        try {
            const result = await api.request<T>(method, path, body);
            void refresh(method === 'DELETE' ? 'none' : 'active');
            return result;
        } finally {
            setMethod('');
        }
    };
    return { send, pending: !!method, removing: method === 'DELETE' };
}
