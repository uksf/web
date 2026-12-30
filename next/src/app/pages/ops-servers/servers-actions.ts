import { useRunning } from '../../../ui/use-running';
import { useEffect, useState } from 'react';
import type { ApiError } from '../../../core/api';
import { useCore } from '../../core-context';
import { isApiError, useApiMutation } from '../../query';
import type { LaunchResult, ServerAction } from './server-detail';
import { isSaving, joinNames, serversToStop, type GameServer, type GameServersUpdate, type Mission, type MissionReport, type MissionUploadResponse, type ServerProcess, type StopAllResult, type ValidationReport } from './servers-model';
import { errorText, useTransfer } from './transfer';

export type TrackedProcess = ServerProcess;

export type ServerDialog =
    | { kind: 'stop' | 'delete'; server: GameServer }
    | { kind: 'kill'; server: GameServer; seen: TrackedProcess | null }
    | { kind: 'killAll'; targets: TrackedProcess[] }
    | { kind: 'stopAll'; targets: GameServer[] }
    | { kind: 'report'; report: MissionReport; rest: MissionReport[] }
    | { kind: 'mixed'; files: File[]; skipped: number };

type Update = (change: (current: GameServersUpdate) => GameServersUpdate) => void;

const isReport = (value: unknown): value is ValidationReport => typeof value === 'object' && value !== null && 'title' in value && 'detail' in value;
const controlDialog = (open: ServerDialog | null) => !!open && (open.kind === 'stop' || open.kind === 'kill' || open.kind === 'killAll' || open.kind === 'stopAll' || open.kind === 'mixed');
const lockedError: ApiError = { error: 'Server control has been disabled by an admin. Nothing was sent', statusCode: 423, detailCode: 0, validation: { reports: [] } };
const staleKill = (error: unknown) => isApiError(error) && error.statusCode === 400 && error.error.includes('differ from the ones you confirmed');

function copyProcess(server: GameServer): TrackedProcess | null {
    const process = server.serverProcess;
    if (!process) return null;
    return { processId: process.processId, startedAt: process.startedAt, bootId: process.bootId ?? null, startTicks: process.startTicks ?? null };
}

function plural(count: number, word: string) {
    return `${count} ${word}${count === 1 ? '' : 's'}`;
}

export function launchResult(mission: Mission, reports: ValidationReport[], failed: boolean): LaunchResult | undefined {
    if (!failed && !reports.length) return undefined;
    const errors = reports.filter(report => report.error).length;
    const warnings = reports.length - errors;
    const counts = [errors ? plural(errors, 'problem') : '', warnings ? plural(warnings, 'warning') : ''].filter(Boolean).join(', ');
    const title = failed ? 'Did not launch' : `Launched with ${warnings === 1 ? 'a warning' : 'warnings'}`;
    return { failed, title, summary: `Last launch · ${mission.path}${counts ? ` · ${counts}` : ''}`, problems: reports };
}

export type NotStopped = { refused: StopAllResult['notStopped']; also: string };

export function useServerActions(servers: GameServer[], update: Update, refetch: () => void, onDeleted: () => void, onNotStopped: (result: NotStopped) => void, locked: boolean, isLocked: () => boolean) {
    const { messages, api } = useCore();
    const transfer = useTransfer();
    const { track, running } = useRunning();
    const [results, setResults] = useState<Record<string, LaunchResult>>({});
    const [dialog, setDialog] = useState<ServerDialog | null>(null);
    const [uploading, setUploading] = useState(false);
    useEffect(() => {
        if (locked) setDialog(current => controlDialog(current) ? null : current);
    }, [locked]);
    const order = useApiMutation<{ previousIndex: number; newIndex: number }>('PATCH', '/gameservers/order');
    const unlocked = () => isLocked() ? Promise.reject(lockedError) : Promise.resolve();
    const send = (path: string, body?: unknown) => unlocked().then(() => api.request<unknown>('POST', path, body));
    const listTargets = async () => {
        const targets = await api.request<TrackedProcess[]>('GET', '/gameservers/killall');
        if (!Array.isArray(targets)) throw new Error('The running instances could not be listed');
        return targets;
    };
    const prepareKillAll = () => track('all', openKillAll());
    const openKillAll = async () => {
        try { setDialog({ kind: 'killAll', targets: await listTargets() }); }
        catch (error) { messages.failed(errorText(error, 'The running instances could not be listed')); }
    };
    const postKillAll = async (targets: TrackedProcess[]) => {
        try {
            await send(`/gameservers/killall?confirmDataLoss=${servers.some(isSaving)}`, targets);
            refetch();
        } catch (error) {
            if (!staleKill(error)) { messages.failed(errorText(error, 'The instances were not killed')); return; }
            try { setDialog({ kind: 'killAll', targets: await listTargets() }); }
            catch (next) { messages.failed(errorText(next, 'The running instances could not be listed')); }
        }
    };
    const busy = (key: string, work: () => Promise<unknown>) =>
        track(key, work().then(() => { refetch(); }, error => messages.failed(errorText(error, 'An error occurred'))));
    const actionOn = (server: GameServer) => (['launch', 'stop', 'kill', 'delete'] satisfies ServerAction[]).find(action => running(`${action}:${server.id}`));
    const prepareStopAll = () => {
        const targets = serversToStop(servers);
        if (targets.length) setDialog({ kind: 'stopAll', targets });
    };
    const postStopAll = async (targets: GameServer[]) => {
        await unlocked();
        const { stopped, notStopped } = await api.request<StopAllResult>('POST', '/gameservers/stopall', { confirm: true });
        const unnamed = stopped.filter(({ id }) => !targets.some(server => server.id === id)).map(({ name }) => name);
        const also = unnamed.length ? `${joinNames(unnamed)} ${unnamed.length === 1 ? 'was' : 'were'} also stopped` : '';
        if (notStopped.length) onNotStopped({ refused: notStopped, also });
        else if (also) messages.attention(also);
        else if (!stopped.length) messages.attention('No server was stopped');
    };
    const launch = (server: GameServer, mission: Mission) => track(`launch:${server.id}`, postLaunch(server, mission));
    const postLaunch = async (server: GameServer, mission: Mission) => {
        setResults(({ [server.id]: _, ...rest }) => rest);
        try {
            const reports = await send(`/gameservers/${encodeURIComponent(server.id)}/launch`, { missionName: mission.path });
            const result = launchResult(mission, Array.isArray(reports) ? reports.filter(isReport) : [], false);
            if (result) setResults(current => ({ ...current, [server.id]: result }));
            refetch();
        } catch (error) {
            const reports = isApiError(error) && error.statusCode === 400 && error.detailCode === 1 && error.validation ? error.validation.reports.filter(isReport) : null;
            const result = reports ? launchResult(mission, reports, true) : undefined;
            if (result) setResults(current => ({ ...current, [server.id]: result }));
            else messages.failed(errorText(error, 'The server did not launch'));
        }
    };
    const stop = (server: GameServer) => server.status.players.length ? setDialog({ kind: 'stop', server }) : void busy(`stop:${server.id}`, () => send(`/gameservers/${encodeURIComponent(server.id)}/stop`));
    const confirm = () => {
        const open = dialog;
        setDialog(null);
        if (!open) return;
        if (open.kind === 'stop') void busy(`stop:${open.server.id}`, () => send(`/gameservers/${encodeURIComponent(open.server.id)}/stop`));
        if (open.kind === 'kill') void busy(`kill:${open.server.id}`, () => send(`/gameservers/${encodeURIComponent(open.server.id)}/kill?confirmDataLoss=${isSaving(open.server)}`, open.seen));
        if (open.kind === 'delete') void busy(`delete:${open.server.id}`, async () => { await api.request('DELETE', `/gameservers/${encodeURIComponent(open.server.id)}`); onDeleted(); });
        if (open.kind === 'killAll') void track('all', postKillAll(open.targets));
        if (open.kind === 'stopAll') void busy('stopAll', () => postStopAll(open.targets));
        if (open.kind === 'mixed') void upload(open.files);
        if (open.kind === 'report' && open.rest.length) setDialog({ kind: 'report', report: open.rest[0], rest: open.rest.slice(1) });
    };
    const upload = async (files: File[]) => {
        if (!files.length) return;
        const form = new FormData();
        for (const file of files) form.append(file.name, file);
        setUploading(true);
        try {
            await unlocked();
            const response = await transfer.upload<MissionUploadResponse>('/missions/upload', form);
            update(current => ({ ...current, missions: response.missions }));
            const [first, ...rest] = response.missionReports;
            if (first) setDialog({ kind: 'report', report: first, rest });
        } catch (error) {
            messages.failed(errorText(error, 'Max size for all selected files is 50MB'));
        } finally {
            setUploading(false);
        }
    };
    const dropFiles = (files: File[]) => {
        const pbos = files.filter(file => /\.pbo$/i.test(file.name));
        if (!files.length) return;
        if (!pbos.length) messages.attention('None of those files are PBO files', { icon: 'block', body: 'Drop .pbo mission files only' });
        else if (pbos.length < files.length) setDialog({ kind: 'mixed', files: pbos, skipped: files.length - pbos.length });
        else void upload(pbos);
    };
    const move = (from: number, to: number) => {
        update(current => {
            const list = [...current.servers];
            const [moved] = list.splice(from, 1);
            list.splice(to, 0, moved);
            return { ...current, servers: list };
        });
        order.mutateAsync({ previousIndex: from, newIndex: to }).catch(error => { messages.failed(errorText(error, 'The order could not be saved')); refetch(); });
    };
    const toggleControl = (disabled: boolean) => send('/gameservers/disabled', { state: !disabled }).then(refetch).catch(error => messages.failed(errorText(error, 'An error occurred')));
    const openDialog = (next: Exclude<ServerDialog, { kind: 'kill' }> | { kind: 'kill'; server: GameServer } | null) => {
        if (next?.kind === 'kill') setDialog({ kind: 'kill', server: next.server, seen: copyProcess(next.server) });
        else setDialog(next);
    };
    return { running, actionOn, results, dialog, uploading, setDialog: openDialog, launch, stop, confirm, prepareKillAll, prepareStopAll, upload, dropFiles, move, toggleControl, dismiss: (id: string) => setResults(({ [id]: _, ...rest }) => rest) };
}
