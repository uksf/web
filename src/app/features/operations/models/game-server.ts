import { IDropdownElement } from '@app/shared/components/elements/dropdown-base/dropdown-base.component';
import { ValidationReport } from '@app/shared/models/response';

export interface GameServerStatus {
    map: string;
    maxPlayers: string;
    parsedUptime: string;
    launching: boolean;
    stopPhase: StopPhase;
    killAllowedAt: string | null;
    running: boolean;
    mission: string;
    players: string[];
    startedAt: string | null;
    currentMissionSessionId?: string | null;
}

export enum GameServerOption {
    None = 0,
    Singleton = 1,
    Dcg = 2
}

export enum StopPhase {
    None = 0,
    Ending = 1,
    Saving = 2,
    Stopping = 3,
    Delivering = 4
}

export interface TrackedProcess {
    processId: number;
    startedAt: string;
    bootId?: string | null;
    startTicks?: number | null;
}

export interface GameServer {
    id: string;
    name: string;
    launchedBy: string;
    status: GameServerStatus;
    serverProcess?: TrackedProcess | null;
    serverOption?: GameServerOption;
    logSources?: RptLogSource[];
    missionSelection?: IDropdownElement;
    statusText?: string;
}

export interface GameServersUpdate {
    servers: GameServer[];
    instanceCount: number;
    missions: Mission[];
}

export interface GameServerUpdate {
    server: GameServer;
    instanceCount: number;
}

export interface StoppedGameServer {
    id: string;
    name: string;
}

export interface NotStoppedGameServer extends StoppedGameServer {
    reason: string;
}

export interface StopAllServersResponse {
    stopped: StoppedGameServer[];
    notStopped: NotStoppedGameServer[];
}

export interface MissionUploadResponse {
    missions: Mission[];
    missionReports: MissionReport[];
}

export interface Mission {
    map: string;
    name: string;
    path: string;
    size: number;
    lastModified: string;
}

export interface MissionReport {
    mission: string;
    reports: ValidationReport[];
}

export interface ServerMod {
    name: string;
    path: string;
    selected?: boolean;
    serverMod?: boolean;
}

export interface ServerModsResetResponse {
    availableMods: ServerMod[];
    mods: ServerMod[];
    serverMods: ServerMod[];
}

export interface RptLogSource {
    name: string;
    isServer: boolean;
}

export interface RptLogSearchResult {
    lineIndex: number;
    text: string;
}
