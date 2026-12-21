import { StopPhase } from '@app/features/operations/models/game-server';
import { GameServerLifecycle, LifecycleProducer, ReportedProducer } from '../../models/server-lifecycle';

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
    departed: string[];
    diagnostics: string[];
    phases: Transition[];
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
    if (server.goal) return server.goal;
    return server.status.stopPhase !== StopPhase.None || server.status.stopRequestedAt ? 'shutdown' : 'none reported';
}

export function phaseText(phase: string | null | undefined, phaseAt: string | null | undefined, now: number, fallback: string): string {
    if (!phase) return fallback;
    if (!phaseAt) return phase;
    const seconds = Math.max(0, Math.floor((now - Date.parse(phaseAt)) / 1000));
    const minutes = Math.floor(seconds / 60);
    const rest = seconds % 60;
    return `${phase}, ${minutes > 0 ? `${minutes}m ${rest}s` : `${seconds}s`}`;
}

function uploadText(producer: LifecycleProducer): string {
    const state = producer.segments === 0 ? 'nothing uploaded' : `${producer.segments} segment${producer.segments === 1 ? '' : 's'} uploaded (last #${producer.lastSegNo}, ${formatBytes(producer.bytes)})`;
    return `${state}${producer.tokenIssued ? ', token issued' : ''}`;
}

export function producerText(producer: LifecycleProducer): string {
    const state = producer.segments === 0 ? `open, ${uploadText(producer)}` : uploadText(producer);
    return `#${producer.producerId} ${producer.role}: ${state}`;
}

export function reportedProducerText(producer: ReportedProducer, upload: LifecycleProducer | undefined): string {
    const seal = `#${producer.id} ${producer.role || upload?.role || 'unknown'}: ${producer.seal || 'open'}`;
    return upload ? `${seal}, ${uploadText(upload)}` : seal;
}

function diagnosticText(producer: LifecycleProducer): string {
    return `#${producer.producerId} ${producer.role}: ${uploadText(producer)}`;
}

function producerLines(server: GameServerLifecycle): { active: string[]; departed: string[]; diagnostics: string[] } {
    const reported = server.reportedProducers ?? [];
    const uploads = new Map(server.producers.map((producer) => [producer.producerId, producer]));
    const reportedIds = new Set(reported.map((producer) => producer.id));
    const lines = reported
        .map((producer) => ({ id: producer.id, departed: producer.departed, text: reportedProducerText(producer, uploads.get(producer.id)) }))
        .sort((left, right) => left.id - right.id);
    const diagnostics = server.producers
        .filter((producer) => !reportedIds.has(producer.producerId))
        .map((producer) => ({ id: producer.producerId, text: diagnosticText(producer) }))
        .sort((left, right) => left.id - right.id);
    return {
        active: lines.filter((line) => !line.departed).map((line) => line.text),
        departed: lines.filter((line) => line.departed).map((line) => line.text),
        diagnostics: diagnostics.map((line) => line.text)
    };
}

function phaseHistory(server: GameServerLifecycle): Transition[] {
    return (server.phases ?? []).map((phase) => ({ label: `${phase.goal}:${phase.phase}`, at: phase.at }));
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

export function lifecycleRow(server: GameServerLifecycle, now: number): LifecycleRow {
    const report = server.lastSaveReport;
    const save = server.lastSave;
    const producers = producerLines(server);
    return {
        serverId: server.serverId,
        name: server.name,
        process: processState(server),
        processDetail: processDetail(server),
        phase: phaseText(server.phase, server.phaseAt, now, phaseNames[server.status.stopPhase]),
        goal: goal(server),
        session: server.session ? `${server.session.mission} (${server.session.sessionId})${server.session.ended ? ', ended' : ''}` : 'none',
        producers: producers.active,
        departed: producers.departed,
        diagnostics: producers.diagnostics,
        phases: phaseHistory(server),
        saveReport: report ? `${report.outcome} (${report.event})` : 'none reported',
        storedSave: save ? `${save.key}${save.inSession ? ', this session' : ', earlier session'}` : 'none stored',
        lastTransition: lastTransition(server)
    };
}
