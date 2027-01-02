import { RetryButton } from '../../../ui/retry-button';
import { BusyButton } from '../../../ui/busy-button';
import { useRef, useState, type DragEvent, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuthState } from '../../../core/auth-context';
import { loadFailed } from '../../query';
import { PageFailed, PageLoading } from '../../states';
import { OpsFrame, useOpsLayout, type OpsLayout } from './ops-frame';
import { ServerDetail, type DetailProps } from './server-detail';
import { NotStoppedDialog, ServerDialogs } from './server-dialogs';
import { ServerEditor } from './server-editor';
import { ServerLog } from './server-log';
import { useServerActions, type NotStopped } from './servers-actions';
import { useLiveState, useNow, useServersData } from './servers-data';
import { ServerList, ServerPick, ServerToolbar, type LaunchFlag } from './servers-list';
import { isLive, isStopping, serversToStop, type GameServer, type GameServersUpdate } from './servers-model';
import { PhoneServer, PhoneServers } from './servers-phone';

const clock = (at: number) => new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

function LiveStopped({ at, onReconnect }: { at: number; onReconnect: () => unknown }) {
    return <div className="lu" role="status"><i className="mi">sync_problem</i>
        <span className="f">{`Live updates stopped at ${clock(at)}. Server states may be out of date`}</span>
        <RetryButton className="bt s" onRetry={onReconnect}>Reconnect</RetryButton></div>;
}

function hasFiles(event: DragEvent) {
    return Array.from(event.dataTransfer?.types ?? []).includes('Files');
}

type ViewProps = { data: GameServersUpdate; disabled: boolean; isDisabled: () => boolean; layout: OpsLayout; refetch: () => void; update: Parameters<typeof useServerActions>[1]; onNotStopped: (result: NotStopped) => void };

function ServersView({ data, disabled, isDisabled, layout, refetch, update, onNotStopped }: ViewProps) {
    const [params] = useSearchParams();
    const navigate = useNavigate();
    const { permissions } = useAuthState();
    const admin = permissions.includes('ADMIN');
    const superadmin = permissions.includes('SUPERADMIN');
    const canEditMods = permissions.includes('SR5');
    const locked = (disabled || isDisabled()) && !admin;
    const now = useNow();
    const phone = layout === 'phone';
    const actions = useServerActions(data.servers, update, refetch, () => navigate('?'), onNotStopped, locked, () => !admin && isDisabled());
    const [missions, setMissions] = useState<Record<string, string>>({});
    const [dropping, setDropping] = useState(false);
    const picker = useRef<HTMLInputElement>(null);
    const servers = data.servers;
    const find = (id: string | null) => servers.find(server => server.id === id);
    const logServer = find(params.get('log'));
    const chosen = find(params.get('server'));
    const selected = chosen ?? (phone ? undefined : servers[0]);
    const adding = params.get('add') === '1' && admin;
    const editing = params.get('edit') === '1' && chosen && (admin || canEditMods) && !isLive(chosen) ? chosen : undefined;
    const flags: Record<string, LaunchFlag> = Object.fromEntries(Object.entries(actions.results).map(([id, result]) => [id, result.failed ? 'error' : 'warning']));
    const detailProps = (server: GameServer): DetailProps => ({
        server, missions: data.missions, mission: data.missions.find(item => item.path === missions[server.id]) ?? null, result: actions.results[server.id],
            admin, canEditMods, locked, running: actions.actionOn(server), now, phone,
        actions: {
            onStop: () => actions.stop(server), onKill: () => actions.setDialog({ kind: 'kill', server }), onDelete: () => actions.setDialog({ kind: 'delete', server }),
            onLaunch: () => { const mission = data.missions.find(item => item.path === missions[server.id]); if (mission) void actions.launch(server, mission); },
            onMission: mission => setMissions({ ...missions, [server.id]: mission.path }), onDismiss: () => actions.dismiss(server.id)
        }
    });
    const done = (id?: string) => { refetch(); navigate(id ? `?server=${encodeURIComponent(id)}` : '?'); };
    const editor = (server?: GameServer) => <ServerEditor key={server?.id ?? 'new'} server={server} admin={admin} canEditMods={canEditMods} phone={phone} deleting={!!server && actions.actionOn(server) === 'delete'}
        onDone={done} onDelete={() => server && actions.setDialog({ kind: 'delete', server })} />;
    const toolbar = <ServerToolbar admin={admin} canKillAll={superadmin} canStopAll={serversToStop(servers).length > 0} stopping={actions.running('stopAll')} killing={actions.running('all')}
        disabled={disabled} locked={locked} instanceCount={data.instanceCount} uploading={actions.uploading} vertical={phone}
        onToggle={() => void actions.toggleControl(disabled)} onStopAll={actions.prepareStopAll} onKillAll={() => void actions.prepareKillAll()} onUpload={() => picker.current?.click()} />;
    const dialogs = <ServerDialogs dialog={actions.dialog} servers={servers} onCancel={() => actions.setDialog(null)} onConfirm={actions.confirm} />;
    const input = <input ref={picker} type="file" accept=".pbo" multiple className="ops-vh" tabIndex={-1} aria-label="Mission files"
        onChange={event => { const files = Array.from(event.target.files ?? []); event.target.value = ''; void actions.upload(files); }} />;
    const stop = (server: GameServer) => isLive(server) && !isStopping(server)
        ? <BusyButton busy={!!actions.actionOn(server)} spin={actions.actionOn(server) === 'stop'} type="button" className={locked ? 'b2 off' : 'b2'} disabled={locked}
        onClick={() => actions.stop(server)}>Stop</BusyButton> : null;
    const dragProps = locked ? {} : {
        onDragEnter: (event: DragEvent) => { if (hasFiles(event)) setDropping(true); },
        onDragOver: (event: DragEvent) => { if (hasFiles(event)) event.preventDefault(); },
        onDragLeave: (event: DragEvent) => { if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) setDropping(false); },
        onDrop: (event: DragEvent) => { event.preventDefault(); setDropping(false); actions.dropFiles(Array.from(event.dataTransfer?.files ?? [])); }
    };
    let body: ReactNode;
    if (logServer) body = <ServerLog key={logServer.id} server={logServer} line={Number(params.get('line')) || undefined} phone={phone} stop={stop(logServer)} />;
    else if (phone && (adding || editing)) body = editor(editing);
    else if (phone && selected) body = <PhoneServer {...detailProps(selected)} />;
    else if (phone) body = <PhoneServers toolbar={toolbar} servers={servers} flags={flags} admin={admin} onMove={actions.move} />;
    else {
        const list = layout === 'tablet' && selected && !adding
            ? <ServerPick servers={servers} selected={selected} admin={admin} />
            : <ServerList servers={servers} selected={adding ? undefined : selected?.id} flags={flags} admin={admin} onMove={actions.move} />;
        const detail = adding ? editor() : editing ? editor(editing)
            : selected ? <ServerDetail {...detailProps(selected)} />
            : <div className="pn sdt emp"><div className="emp8"><i className="mi">dns</i><b>No game servers yet</b>
            <span>{admin ? 'Add a server to launch missions on it' : 'An admin adds the game servers'}</span></div></div>;
        const drop = <div className="drop" data-testid="drop-zone"><i className="mi">upload_file</i><b>Drop missions to upload them</b><span>Only .pbo files upload. Up to 50 MB in total</span></div>;
        body = <div className="sv">{toolbar}{dropping ? drop : <div className="sld8">{list}{detail}</div>}</div>;
    }
    return <div className="p1body"><div className="rel" {...dragProps}>{body}{input}{dialogs}</div></div>;
}

export function ServersPage() {
    const layout = useOpsLayout();
    const { servers, disabled, isDisabled, refetch, update } = useServersData();
    const now = useNow();
    const live = useLiveState(now);
    const [notStopped, setNotStopped] = useState<NotStopped | null>(null);
    const strip = live.stoppedAt !== null && servers.data ? <LiveStopped at={live.stoppedAt} onReconnect={() => Promise.all([live.reconnect(), refetch()])} /> : undefined;
    const content = servers.isPending ? <div className="p1body"><PageLoading shape="split" label="Loading servers" /></div>
        : !servers.data || loadFailed(servers) ? <PageFailed title="The servers did not load" detail={servers.error?.statusCode ? servers.error.error : undefined} onRetry={refetch} />
            : loadFailed(disabled) ? <PageFailed title="Server control state did not load" onRetry={refetch} />
                : disabled.isPending ? <div className="p1body"><PageLoading shape="split" label="Loading server control state" /></div>
                    : <ServersView data={servers.data} disabled={disabled.data !== false} isDisabled={isDisabled} layout={layout} refetch={refetch} update={update} onNotStopped={setNotStopped} />;
    return <OpsFrame page="servers" layout={layout} strip={strip}>{content}{notStopped ? <NotStoppedDialog result={notStopped} onClose={() => setNotStopped(null)} /> : null}</OpsFrame>;
}
