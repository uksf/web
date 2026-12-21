import { GameServerStatus } from '@app/features/operations/models/game-server';

export interface LifecycleStatus extends GameServerStatus {
    stopRequestedAt: string | null;
    stopPhaseEnteredAt: string | null;
    lastEventReceived: string | null;
    currentMissionSessionId: string | null;
}

export interface SaveReport {
    event: string;
    outcome: string;
    reportedAt: string;
}

export interface LifecycleSession {
    sessionId: string;
    mission: string;
    started: string | null;
    ended: string | null;
}

export interface LifecycleSave {
    key: string;
    saveId: string | null;
    savedAt: string;
    inSession: boolean;
}

export interface LifecycleProducer {
    producerId: number;
    role: string;
    tokenIssued: boolean;
    segments: number;
    lastSegNo: number;
    bytes: number;
    lastUploadAt: string | null;
}

export interface ReportedPhase {
    goal: string;
    phase: string;
    at: string;
}

export interface ReportedProducer {
    id: number;
    role: string;
    seal: string;
    departed: boolean;
}

export interface GameServerLifecycle {
    serverId: string;
    name: string;
    processId: number | null;
    processStartedAt: string | null;
    headlessClientProcesses: number;
    status: LifecycleStatus;
    lastSaveReport: SaveReport | null;
    session: LifecycleSession | null;
    lastSave: LifecycleSave | null;
    producers: LifecycleProducer[];
    run?: string | null;
    goal?: string | null;
    phase?: string | null;
    phaseAt?: string | null;
    phases?: ReportedPhase[] | null;
    reportedProducers?: ReportedProducer[] | null;
}
