export const stopPhase = { none: 0, ending: 1, saving: 2, stopping: 3, delivering: 4 } as const;
export const serverOption = { none: 0, runAlone: 1, dcg: 2 } as const;
export const environments = ['Release', 'RC', 'Dev'] as const;

export type GameServerStatus = {
    map: string | null;
    maxPlayers: string | null;
    mission: string | null;
    players: string[];
    running: boolean;
    launching: boolean;
    stopPhase: number;
    killAllowedAt: string | null;
    startedAt: string | null;
    currentMissionSessionId?: string | null;
};

export type ServerMod = { name: string; path: string; isDuplicate?: boolean; pathRelativeToServerExecutable?: string };
export type LogSource = { name: string; isServer: boolean };

export type ServerProcess = { processId: number; startedAt: string; bootId?: string | null; startTicks?: number | null };

export type GameServer = {
    id: string;
    name: string;
    hostName: string;
    port: number;
    apiPort: number;
    numberHeadlessClients: number;
    profileName: string;
    password: string;
    adminPassword: string;
    environment: number;
    serverOption: number;
    launchedBy: string | null;
    mods: ServerMod[];
    serverMods: ServerMod[];
    status: GameServerStatus;
    serverProcess?: ServerProcess | null;
    logSources?: LogSource[];
};

export type Mission = { map: string; name: string; path: string; size: number; lastModified: string };
export type GameServersUpdate = { servers: GameServer[]; instanceCount: number; missions: Mission[] };
export type GameServerUpdate = { server: GameServer; instanceCount: number };
export type ValidationReport = { title: string; detail: string; error: boolean };
export type MissionReport = { mission: string; reports: ValidationReport[] };
export type MissionUploadResponse = { missions: Mission[]; missionReports: MissionReport[] };

export type StopAllResult = { stopped: { id: string; name: string }[]; notStopped: { id: string; name: string; reason: string }[] };

export type ServerState = 'Running' | 'Launching' | 'Waiting' | 'Offline' | 'Ending' | 'Saving' | 'Saving to API' | 'Stopping';

export function serverState(server: GameServer): ServerState {
    const phase = server.status.stopPhase;
    if (phase === stopPhase.ending) return 'Ending';
    if (phase === stopPhase.saving) return 'Saving';
    if (phase === stopPhase.delivering) return 'Saving to API';
    if (phase === stopPhase.stopping) return 'Stopping';
    if (server.status.launching) return 'Launching';
    if (!server.status.running) return 'Offline';
    if (!server.status.startedAt) return 'Waiting';
    return 'Running';
}

const colourVar: Record<ServerState, string> = {
    Running: 'var(--state-running)', Launching: 'var(--state-launching)', Waiting: 'var(--state-waiting)', Offline: 'var(--state-offline)',
    Ending: 'var(--state-saving)', Saving: 'var(--state-saving)', 'Saving to API': 'var(--state-saving)', Stopping: 'var(--state-saving)'
};

export const stateColour = (state: ServerState) => colourVar[state];

export const isStopping = (server: GameServer) => server.status.stopPhase !== stopPhase.none;
export const isSaving = (server: GameServer) => ([stopPhase.ending, stopPhase.saving, stopPhase.delivering] as number[]).includes(server.status.stopPhase);
export const isOffline = (server: GameServer) => !server.status.running && !server.status.launching && !isStopping(server);
export const isLive = (server: GameServer) => server.status.running || server.status.launching || isStopping(server);

export function killAllowed(server: GameServer, now: number): boolean {
    if (!isStopping(server)) return true;
    return !!server.status.killAllowedAt && now >= Date.parse(server.status.killAllowedAt);
}

const pad = (value: number) => String(value).padStart(2, '0');

export function uptime(server: GameServer, now: number): string {
    if (!server.status.startedAt || !server.status.running) return '';
    const elapsed = Math.max(0, Math.floor((now - Date.parse(server.status.startedAt)) / 1000));
    return `${pad(Math.floor(elapsed / 3600))}:${pad(Math.floor((elapsed % 3600) / 60))}:${pad(elapsed % 60)}`;
}

export const missionLabel = (mission: Mission) => `${mission.map}, ${mission.name}`;
export const environmentName = (value: number) => environments[value] ?? 'Release';

export function stopMessage(server: GameServer) {
    return { title: `Stop ${server.name}?`, lead: `${server.status.players.length} players are still on ${server.name}`, detail: 'Stopping the server disconnects them' };
}

export const serversToStop = (servers: GameServer[]) => servers.filter(server => server.status.running && !!server.status.currentMissionSessionId && !isStopping(server));

export const joinNames = (names: string[]) => names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

export function stopAllMessage(servers: GameServer[]) {
    const single = servers.length === 1;
    const title = single ? `Stop ${servers[0].name}?` : `Stop ${servers.length} servers?`;
    const lead = `${joinNames(servers.map(server => server.name))} will save and shut down`;
    const occupied = servers.filter(server => server.status.players.length > 0);
    const players = (server: GameServer) => `${server.status.players.length} player${server.status.players.length === 1 ? '' : 's'}`;
    const detail = occupied.length === 0 ? 'No players are connected'
        : occupied.length === 1 ? `${players(occupied[0])} ${occupied[0].status.players.length === 1 ? 'is' : 'are'} still on ${occupied[0].name} and will be disconnected`
            : `${joinNames(occupied.map(server => `${players(server)} on ${server.name}`))} will be disconnected`;
    return { title, lead, detail, action: single ? 'Stop server' : `Stop ${servers.length} servers` };
}

export function killMessage(server: GameServer) {
    if (isSaving(server)) return { title: `Kill ${server.name} while it saves?`, lead: 'Persistence data that has not reached the API is lost', detail: 'The process ends at once', action: 'Kill server anyway' };
    return { title: `Kill ${server.name}?`, lead: 'The process ends at once', detail: 'This can leave the server in a bad state', action: 'Kill server' };
}

export function mixedUploadMessage(files: File[], skipped: number) {
    const uploads = files.length === 1 ? 'This file uploads' : `These ${files.length} upload`;
    return {
        title: 'Upload only the PBO files?',
        lead: `${skipped} of the files you dropped ${skipped === 1 ? 'is not a PBO' : 'are not PBOs'}`,
        detail: `${uploads}: ${files.map(file => file.name).join(', ')}`,
        action: files.length === 1 ? 'Upload 1 file' : `Upload ${files.length} files`
    };
}

export function killAllMessage(servers: GameServer[], count: number): string {
    const saving = servers.filter(isSaving).map(server => server.name);
    if (!saving.length) return `There could be players still on. Killing all ${count} could have unexpected effects on the servers`;
    const names = `${joinNames(saving)} ${saving.length === 1 ? 'is' : 'are'}`;
    return `${names} still saving. Killing all ${count} now loses any persistence data that has not reached the API`;
}
