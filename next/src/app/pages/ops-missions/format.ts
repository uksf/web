import type { Status } from '../../../ops-missions-bits';
import { CampaignStatus, FileState, MissionStatus, OperationStatus, type Campaign, type MissionSummary } from './data';

const knownMaps: Record<string, string> = {
    altis: '#c2a878', stratis: '#9eb56b', malden: '#7cb0d4', tanoa: '#2d9d5f', livonia: '#4a7c42', vr: '#06b6d4', chernarus: '#7a9153', takistan: '#d4a574', sahrani: '#14b8a6',
    lingor: '#2d6b3f', lythium: '#c89963', panthera: '#059669', fallujah: '#e07b3c', kunduz: '#c89963', reshmaan: '#a05a3e', zargabad: '#e8944a', porto: '#3b82f6', bystrica: '#d97706', virolahti: '#3f6e3a', sara: '#4ba0c4'
};
export const missingFile = { color: '#e06c5a' };
const fallbackHues = [0, 15, 30, 120, 145, 170, 190, 210, 235, 265, 295, 325];

function hash(text: string): number {
    let value = 0;
    for (const char of text.toLowerCase()) value = (char.charCodeAt(0) + ((value << 5) - value)) | 0;
    return Math.abs(value);
}

export function mapColour(map: string): string {
    if (!map) return 'hsl(0, 0%, 50%)';
    return knownMaps[map.toLowerCase()] ?? `hsl(${fallbackHues[hash(map) % fallbackHues.length]}, 65%, 55%)`;
}

export const mapLabel = (map: string) => map && map === map.toLowerCase() ? map.charAt(0).toUpperCase() + map.slice(1) : map;

export function mapOfFile(missionName: string | undefined): string {
    const bare = missionName?.replace(/\.pbo$/i, '') ?? '';
    const dot = bare.lastIndexOf('.');
    return dot > 0 ? bare.slice(dot + 1) : '';
}

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const two = (value: number) => String(value).padStart(2, '0');

export const clock = (date: Date) => `${two(date.getHours())}:${two(date.getMinutes())}`;
export const dayMonth = (date: Date) => `${date.getDate()} ${months[date.getMonth()]}`;
export const weekday = (date: Date) => `${days[date.getDay()]} ${dayMonth(date)}`;
export const when = (iso: string) => { const date = new Date(iso); return `${weekday(date)}, ${clock(date)}`; };
export const fullDate = (date: Date) => `${days[date.getDay()]} ${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;

export function shortDate(iso: string, now = new Date()): string {
    const date = new Date(iso);
    return date.getFullYear() === now.getFullYear() ? dayMonth(date) : `${dayMonth(date)} ${date.getFullYear()}`;
}

export function untilText(iso: string, now = new Date()): string {
    const target = new Date(iso);
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const day = new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime();
    const count = Math.round((day - start) / 86_400_000);
    if (count < 0) return `${plural(-count, 'day')} ago`;
    if (count === 0) return 'today';
    if (count === 1) return 'tomorrow';
    return `in ${count} days`;
}

export function campaignDates(campaign: Campaign): string {
    const start = campaign.start ? new Date(campaign.start) : null;
    const end = campaign.end ? new Date(campaign.end) : null;
    if (start && end) return start.getFullYear() === end.getFullYear() ? `${months[start.getMonth()]} – ${months[end.getMonth()]} ${end.getFullYear()}` : `${months[start.getMonth()]} ${start.getFullYear()} – ${months[end.getMonth()]} ${end.getFullYear()}`;
    if (start) return `From ${months[start.getMonth()]} ${start.getFullYear()}`;
    return 'No dates yet';
}

export function missionSpan(missions: MissionSummary[]): string {
    const times = missions.map(dto => new Date(dto.mission.scheduledTime)).sort((a, b) => a.getTime() - b.getTime());
    if (!times.length) return 'No missions yet';
    const first = times[0];
    const last = times[times.length - 1];
    if (first.getTime() === last.getTime() || dayMonth(first) === dayMonth(last)) return dayMonth(first);
    return first.getMonth() === last.getMonth() ? `${first.getDate()} – ${dayMonth(last)}` : `${dayMonth(first)} – ${dayMonth(last)}`;
}

export function missionOpen(mission: { status: number; scheduledTime: string; launchedAt?: string | null }, now = new Date()): boolean {
    if (mission.status !== MissionStatus.Scheduled) return false;
    if (mission.launchedAt) return true;
    return Date.parse(mission.scheduledTime) >= now.getTime();
}

export function autoLaunchPending(mission: { autoLaunch: boolean; launchedAt?: string | null }): boolean {
    return mission.autoLaunch && !mission.launchedAt;
}

export function playedSummary(missions: MissionSummary[], now = new Date()): string {
    const played = missions.filter(dto => dto.mission.status === MissionStatus.Complete).length;
    const left = missions.filter(dto => missionOpen(dto.mission, now)).length;
    const missed = missions.length - played - left;
    return [played ? `${played} played` : '', left ? `${left} to come` : '', missed ? `${missed} past` : ''].filter(Boolean).join(' · ') || 'No missions yet';
}

export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

export const campaignStatus = (status: number): Status => status === CampaignStatus.Current ? 'Current' : status === CampaignStatus.Upcoming ? 'Upcoming' : 'Past';
export const operationStatus = (status: number): Status => status === OperationStatus.Current ? 'Current' : status === OperationStatus.Upcoming ? 'Upcoming' : 'Past';

export function nextMission<T extends MissionSummary>(missions: T[], now = new Date()): T | undefined {
    return missions.filter(dto => missionOpen(dto.mission, now)).sort((a, b) => Date.parse(a.mission.scheduledTime) - Date.parse(b.mission.scheduledTime))[0];
}

export function missionStatus(dto: MissionSummary, next?: MissionSummary, now = new Date()): { status: Status; tone?: Status } {
    if (dto.mission.status === MissionStatus.Complete) return { status: 'Complete' };
    if (!missionOpen(dto.mission, now)) return { status: 'Past' };
    return next && next.mission.id === dto.mission.id ? { status: 'Scheduled', tone: 'Next' } : { status: 'Scheduled' };
}

export const fileMissing = (dto: MissionSummary) => !dto.mission.missionName || (dto.missionFileState === FileState.Missing && dto.mission.status === MissionStatus.Scheduled);

export type LaunchState = 'launched' | 'inProgress' | 'fileMissing' | 'scheduled';

export function launchState(dto: MissionSummary, now = new Date()): LaunchState {
    if (dto.mission.launchedAt) return new Date(dto.mission.launchedAt).toDateString() === now.toDateString() ? 'inProgress' : 'launched';
    return fileMissing(dto) ? 'fileMissing' : 'scheduled';
}

export const launchesByItself = (dto: MissionSummary, now = new Date()) => dto.mission.autoLaunch && missionOpen(dto.mission, now) && launchState(dto, now) === 'scheduled';

export function nextMissionFacts(dto: MissionSummary, withMap: boolean, now = new Date()): [string, string, { color: string }?][] {
    const { mission } = dto;
    const state = launchState(dto, now);
    const timing = state === 'inProgress' ? 'in progress' : state === 'launched' ? '' : untilText(mission.scheduledTime, now);
    const facts: [string, string, { color: string }?][] = [['event', timing ? `${when(mission.scheduledTime)} · ${timing}` : when(mission.scheduledTime)]];
    const map = mapLabel(mapOfFile(mission.missionName));
    if (withMap && map) facts.push(['map', map]);
    if (state === 'fileMissing') facts.push(['warning', 'No mission file', missingFile]);
    if (launchesByItself(dto, now)) facts.push(['schedule', `Launches by itself at ${clock(new Date(mission.scheduledTime))}`]);
    if (mission.launchedAt) facts.push(['play_circle', `Launched ${when(mission.launchedAt)}`]);
    return facts;
}

export function campaignMaps(missions: MissionSummary[]): string {
    const maps: string[] = [];
    for (const dto of missions) {
        const map = mapLabel(mapOfFile(dto.mission.missionName));
        if (map && !maps.includes(map)) maps.push(map);
    }
    return maps.join(' · ');
}

export function fileSize(bytes: number): string {
    if (!bytes || bytes <= 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}
