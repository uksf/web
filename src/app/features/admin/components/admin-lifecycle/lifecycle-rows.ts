import { StopPhase } from '@app/features/operations/models/game-server';
import { GameServerLifecycle, LifecycleProducer } from '../../models/server-lifecycle';

export interface Transition {
    label: string;
    at: string;
}

export interface LifecycleRow {
    serverId: string;
    name: string;
    process: string;
    processDetail: string;
    phase: string;
    goal: string;
    session: string;
    producers: string[];
    saveReport: string;
    storedSave: string;
    lastTransition: Transition | null;
}

const phaseNames: Record<StopPhase, string> = {
    [StopPhase.None]: 'none',
    [StopPhase.Ending]: 'ending',
    [StopPhase.Saving]: 'saving',
    [StopPhase.Stopping]: 'stopping',
    [StopPhase.Delivering]: 'delivering save'
};

export function processState(server: GameServerLifecycle): string {
    if (server.status.stopPhase !== StopPhase.None) return 'stopping';
    if (server.status.launching) return 'launching';
    if (server.status.running) return 'running';
    if (server.processId !== null) return 'process up, no status';
    return 'stopped';
}

function processDetail(server: GameServerLifecycle): string {
    if (server.processId === null) return '';
    return `pid ${server.processId}, ${server.headlessClientProcesses} HC process${server.headlessClientProcesses === 1 ? '' : 'es'}`;
}

function goal(server: GameServerLifecycle): string {
    return server.status.stopPhase !== StopPhase.None || server.status.stopRequestedAt ? 'shutdown' : 'none reported';
}

export function producerText(producer: LifecycleProducer): string {
    const state = producer.segments === 0 ? 'open, nothing uploaded' : `${producer.segments} segment${producer.segments === 1 ? '' : 's'} uploaded (last #${producer.lastSegNo}, ${formatBytes(producer.bytes)})`;
    const token = producer.tokenIssued ? ', token issued' : '';
    return `#${producer.producerId} ${producer.role}: ${state}${token}`;
}

function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function lastTransition(server: GameServerLifecycle): Transition | null {
    const candidates: [string, string | null | undefined][] = [
        ['process started', server.processStartedAt],
        ['mission started', server.session?.started],
        ['mission running', server.status.startedAt],
        ['stop requested', server.status.stopRequestedAt],
        [`entered ${phaseNames[server.status.stopPhase]}`, server.status.stopPhaseEnteredAt],
        ['mission ended', server.session?.ended],
        [`${server.lastSaveReport?.event} reported`, server.lastSaveReport?.reportedAt]
    ];
    return candidates
        .filter((candidate): candidate is [string, string] => !!candidate[1])
        .map(([label, at]) => ({ label, at }))
        .reduce<Transition | null>((latest, next) => (!latest || Date.parse(next.at) > Date.parse(latest.at) ? next : latest), null);
}

export function lifecycleRow(server: GameServerLifecycle): LifecycleRow {
    const report = server.lastSaveReport;
    const save = server.lastSave;
    return {
        serverId: server.serverId,
        name: server.name,
        process: processState(server),
        processDetail: processDetail(server),
        phase: phaseNames[server.status.stopPhase],
        goal: goal(server),
        session: server.session ? `${server.session.mission} (${server.session.sessionId})${server.session.ended ? ', ended' : ''}` : 'none',
        producers: server.producers.map(producerText),
        saveReport: report ? `${report.outcome} (${report.event})` : 'none reported',
        storedSave: save ? `${save.key}${save.inSession ? ', this session' : ', earlier session'}` : 'none stored',
        lastTransition: lastTransition(server)
    };
}
