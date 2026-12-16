import { useQuery } from '@tanstack/react-query';
import type { ApiError } from '../../../core/api';
import { useCore } from '../../core-context';
import { apiKey } from '../../query';

type Campaign = { id: string; name: string; status: number };
type Operation = { id: string; title: string };
export type MissionAo = { name: string; x: number; y: number; radius: number | null; terrain: string; worldSize: number | null; source: number; grid?: string | null };
type Mission = { id: string; operationId: string; title: string; scheduledTime: string; missionName?: string; launchedMission?: string | null; warno?: string; status: number; launchedAt?: string | null; launchedServerId?: string | null; ao?: MissionAo | null };
type MissionDto = { mission: Mission; serverName?: string };

export type ScheduledOp = {
    title: string;
    operation: string;
    start: Date;
    launchedAt: Date | null;
    map: string;
    server: string;
    hasWarno: boolean;
    warnoPath: string;
    complete: boolean;
    ao: MissionAo | null;
    launchedServerId: string | null;
    missionName?: string;
    launchedMission?: string | null;
};

const campaignStatus = { past: 1 } as const;
const missionStatus = { scheduled: 0 } as const;

export function mapName(missionName: string | undefined): string {
    const parts = (missionName ?? '').replace(/\.pbo$/i, '').split('.');
    return parts.length > 1 ? parts[parts.length - 1] : '';
}

function toOp(campaignId: string, operations: Operation[], dto: MissionDto): ScheduledOp {
    const { mission } = dto;
    return {
        title: mission.title,
        operation: operations.find(operation => operation.id === mission.operationId)?.title ?? '',
        start: new Date(mission.scheduledTime),
        launchedAt: mission.status === missionStatus.scheduled && mission.launchedAt ? new Date(mission.launchedAt) : null,
        map: mapName(mission.missionName),
        server: dto.serverName ?? '',
        hasWarno: !!mission.warno?.trim(),
        warnoPath: `/operations/campaigns/${campaignId}/operations/${mission.operationId}/missions/${mission.id}/warno`,
        ao: mission.ao ?? null,
        launchedServerId: mission.launchedServerId ?? null,
        missionName: mission.missionName,
        launchedMission: mission.launchedMission ?? null,
        complete: mission.status !== missionStatus.scheduled
    };
}

export const schedulePath = '/campaigns';

export function useSchedule() {
    const { api } = useCore();
    return useQuery<ScheduledOp[], ApiError>({
        queryKey: [...apiKey(schedulePath), 'schedule'],
        refetchInterval: 60_000,
        queryFn: async () => {
            const campaigns = await api.request<Campaign[]>('GET', schedulePath);
            const lists = await Promise.all(campaigns.filter(campaign => campaign.status !== campaignStatus.past).map(async campaign => {
                const [operations, missions] = await Promise.all([
                    api.request<Operation[]>('GET', `/campaigns/${campaign.id}/operations`),
                    api.request<MissionDto[]>('GET', `/campaigns/${campaign.id}/missions`)
                ]);
                return missions.map(dto => toOp(campaign.id, operations, dto));
            }));
            return lists.flat().sort((a, b) => a.start.getTime() - b.start.getTime());
        }
    });
}

export type RunningServers = readonly string[] | 'unknown';
export type ServerMission = { id: string; mission: string | null; running: boolean };

export function missionStem(name: string | null | undefined): string {
    const base = (name ?? '').replace(/\.pbo$/i, '');
    const cut = base.lastIndexOf('.');
    return cut < 0 ? base : base.slice(0, cut);
}

export function isLive(op: ScheduledOp, running: RunningServers, servers: readonly ServerMission[] = []): boolean {
    if (!op.launchedAt || op.complete || running === 'unknown' || !op.launchedServerId || !running.includes(op.launchedServerId)) return false;
    const server = servers.find(item => item.id === op.launchedServerId);
    const launched = op.launchedMission || op.missionName;
    if (!server?.running || !server.mission || !launched) return false;
    const stem = missionStem(launched);
    return stem !== '' && missionStem(server.mission) === stem;
}

export function listedThisWeek(op: ScheduledOp, now: Date, running: RunningServers, servers: readonly ServerMission[] = []): boolean {
    return op.complete || isLive(op, running, servers) || op.start.getTime() >= now.getTime();
}

export function nextMainOp(ops: ScheduledOp[], now: Date, running: RunningServers, servers: readonly ServerMission[] = []): ScheduledOp | null {
    return ops.find(op => isLive(op, running, servers)) ?? ops.find(op => !op.complete && op.start.getTime() >= now.getTime()) ?? null;
}

export function weekDays(now: Date): Date[] {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(now);
    const number = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find(part => part.type === type)?.value);
    const today = new Date(Date.UTC(number('year'), number('month') - 1, number('day'), 12));
    const monday = today.getUTCDate() - ((today.getUTCDay() + 6) % 7);
    return Array.from({ length: 7 }, (_, index) => new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), monday + index, 12)));
}

export function sameDay(a: Date, b: Date): boolean {
    const date = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: 'numeric', day: 'numeric' });
    return date.format(a) === date.format(b);
}

export function countdown(from: Date, to: Date): string {
    const minutes = Math.max(0, Math.floor((to.getTime() - from.getTime()) / 60_000));
    const days = Math.floor(minutes / 1440);
    const hours = Math.floor((minutes % 1440) / 60);
    if (days) return `${days}d ${hours}h`;
    if (hours) return `${hours}h ${minutes % 60}m`;
    return `${minutes}m`;
}

const dayFormat = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'short', day: 'numeric', month: 'short' });
const timeFormat = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const weekdayFormat = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'short' });

export const formatDay = (date: Date) => dayFormat.format(date).replace(',', '');
export const formatTime = (date: Date) => timeFormat.format(date);
export const formatWeekday = (date: Date) => weekdayFormat.format(date);
