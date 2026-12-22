import { stopPhase } from '../ops-servers/servers-model';
import { fullStamp } from './format';

type Status = { running: boolean; launching: boolean; stopPhase: number; stopPhaseEnteredAt: string | null; stopRequestedAt: string | null };
type Upload = { producerId: number; role: string; segments: number; bytes: number; lastUploadAt: string | null };
type Reported = { id: number; role: string | null; seal: string | null; departed: boolean };

export type ServerLifecycle = {
    serverId: string;
    name: string;
    processId: number | null;
    headlessClientProcesses: number;
    status: Status;
    lastSaveReport: { outcome: string; reportedAt: string } | null;
    session: { mission: string | null; started: string | null; ended: string | null } | null;
    lastSave: { savedAt: string; inSession: boolean } | null;
    producers: Upload[];
    run?: string | null;
    goal?: string | null;
    phase?: string | null;
    phaseAt?: string | null;
    phases?: { goal: string; phase: string; at: string }[] | null;
    reportedProducers?: Reported[] | null;
};

export type Tone = '' | 'lc-ok' | 'lc-warn' | 'lc-bad' | 'lc-quiet';
export type Fact = { text: string; tone: Tone };
export type Producer = { key: number; name: string; seal: string; upload: string; at: string };

const stuckAfterMs = 180_000;
const phaseNames: Record<number, string> = { [stopPhase.ending]: 'ending', [stopPhase.saving]: 'saving', [stopPhase.stopping]: 'stopping', [stopPhase.delivering]: 'delivering save' };

export function ageText(ms: number): string {
    const seconds = Math.max(0, Math.floor(ms / 1000));
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    return minutes < 60 ? `${minutes}m ${seconds % 60}s` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

function bytesText(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    return bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function processFact({ status, processId }: ServerLifecycle): Fact {
    if (status.stopPhase !== stopPhase.none) return { text: 'stopping', tone: 'lc-warn' };
    if (status.launching) return { text: 'launching', tone: '' };
    if (status.running) return { text: 'running', tone: 'lc-ok' };
    return { text: processId === null ? 'stopped' : 'process up, no status', tone: '' };
}

function saveFact(report: ServerLifecycle['lastSaveReport']): Fact {
    if (!report) return { text: 'none reported', tone: 'lc-quiet' };
    const tone = report.outcome === 'saved' || report.outcome === 'delivered' ? 'lc-ok' : report.outcome === 'none' ? 'lc-quiet' : 'lc-bad';
    return { text: report.outcome, tone };
}

function producerRow(id: number, role: string | null | undefined, seal: string, upload: Upload | undefined): Producer {
    const segments = upload?.segments ?? 0;
    return {
        key: id,
        name: `#${id} ${role || 'unknown'}`,
        seal,
        upload: upload && segments ? `${segments} ${segments === 1 ? 'segment' : 'segments'}, ${bytesText(upload.bytes)}` : 'nothing uploaded',
        at: upload?.lastUploadAt ? fullStamp(upload.lastUploadAt) : ''
    };
}

function producerGroups(server: ServerLifecycle) {
    const uploads = new Map(server.producers.map(upload => [upload.producerId, upload]));
    const reported = [...server.reportedProducers ?? []].sort((left, right) => left.id - right.id);
    const known = new Set(reported.map(producer => producer.id));
    const row = (producer: Reported) => producerRow(producer.id, producer.role || uploads.get(producer.id)?.role, producer.seal || 'open', uploads.get(producer.id));
    return {
        active: reported.filter(producer => !producer.departed).map(row),
        departed: reported.filter(producer => producer.departed).map(row),
        unreported: server.producers.filter(upload => !known.has(upload.producerId)).sort((left, right) => left.producerId - right.producerId).map(upload => producerRow(upload.producerId, upload.role, 'not reported', upload))
    };
}

function latestMove({ status, phase, phaseAt, goal }: ServerLifecycle) {
    const reported = { phase: phase || '', goal: goal || '', movedAt: phaseAt ? Date.parse(phaseAt) : null };
    if (status.stopPhase === stopPhase.none) return reported;
    const enteredAt = status.stopPhaseEnteredAt ?? status.stopRequestedAt;
    const stop = { phase: phaseNames[status.stopPhase] ?? 'stopping', goal: 'shutdown', movedAt: enteredAt ? Date.parse(enteredAt) : null };
    return reported.phase && (reported.movedAt ?? 0) >= (stop.movedAt ?? 0) ? { ...reported, goal: reported.goal || stop.goal } : stop;
}

export type LifecycleRow = ReturnType<typeof lifecycleRow>;

export function lifecycleRow(server: ServerLifecycle, now: number) {
    const { status, session, lastSave } = server;
    const stopping = status.stopPhase !== stopPhase.none;
    const running = server.processId !== null;
    const { phase, goal, movedAt } = latestMove(server);
    const stuck = stopping && movedAt !== null && now - movedAt >= stuckAfterMs;
    const missing = running ? 'not reported' : 'none reported';
    const phaseFact: Fact = phase
        ? { text: movedAt === null ? phase : `${phase}, ${ageText(now - movedAt)}`, tone: stopping ? 'lc-warn' : 'lc-ok' }
        : { text: running ? 'not reported' : 'none', tone: running ? 'lc-quiet' : '' };
    return {
        id: server.serverId,
        name: server.name,
        stuck,
        stopping,
        process: processFact(server),
        processDetail: running ? `pid ${server.processId}, ${server.headlessClientProcesses} HC` : 'no process',
        phase: phaseFact,
        goal: { text: goal || missing, tone: goal ? '' : 'lc-quiet' } as Fact,
        save: saveFact(server.lastSaveReport),
        saveAt: server.lastSaveReport ? fullStamp(server.lastSaveReport.reportedAt) : '',
        stored: lastSave ? `stored ${fullStamp(lastSave.savedAt)}` : 'none stored',
        storedIn: lastSave ? lastSave.inSession ? 'this session' : 'earlier session' : '',
        mission: session ? session.mission || 'unnamed mission' : 'none',
        sessionDetail: !session ? 'no session' : session.ended ? `ended ${fullStamp(session.ended)}` : session.started ? `started ${fullStamp(session.started)}` : 'start not reported',
        stopNote: status.stopRequestedAt && stopping ? `Stop requested ${fullStamp(status.stopRequestedAt)}` : '',
        stuckNote: stuck && movedAt !== null ? `phase has not moved for ${ageText(now - movedAt)}` : '',
        reports: !running || !!server.run,
        run: server.run || '',
        phases: (server.phases ?? []).map((item, index, all) => ({ label: `${item.goal}:${item.phase}`, at: fullStamp(item.at), current: index === all.length - 1 && item.phase === phase })),
        ...producerGroups(server)
    };
}
