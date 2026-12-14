import { useState } from 'react';
import { ConfirmDialog, deleteServer, stopServer } from './ops-servers-dialogs';
import { ServerEditor } from './ops-servers-edit';
import { newServer, rcServerDraft } from './ops-servers-edit-fixture';
import { defaultMission, launchingTiles, mainTiles, offlineTiles, savingTiles, type LaunchResult } from './ops-servers-fixture';
import { ServerLog } from './ops-servers-log';
import { MissionPicker } from './ops-servers-picker';
import { LaunchResultBlock, Lock, ServerPick, Mods, Players, ServerList, ServerToolbar, StatePill, Tiles } from './ops-servers-list';
import { LoadFailed } from './ui/states';

export type ServerDetailKind = 'running' | 'saving' | 'launching' | 'offline';
export type ServersView = {
    view: 'list' | 'empty' | 'drop' | 'failed' | 'log' | 'detail';
    control?: 'on' | 'disabled';
    detail?: ServerDetailKind;
    mission?: string;
    result?: LaunchResult;
    confirm?: 'stop' | 'delete';
    edit?: 'add' | 'edit';
    picker?: 'open';
};

const names: Record<ServerDetailKind, string> = { running: 'Main', saving: 'Tertiary', launching: 'Secondary', offline: 'Quaternary' };

export type ServerActions = { onStop: () => void; onKill: () => void; onDelete: () => void; onLaunch: (mission: string) => void };

function DetailHead({ kind, locked, actions }: { kind: ServerDetailKind; locked: boolean; actions: ServerActions }) {
    const name = names[kind];
    const log = <a className="b2" href="/ops/servers/Ops-56-Server-log"><i className="mi">description</i>Server log</a>;
    if (kind === 'offline') return <div className="hd"><b>{name}</b><StatePill state="Offline" /><span className="f" />{log}{locked ? null : <><a className="b2" href="/ops/servers/Ops-19-Edit-server"><i className="mi">edit</i>Edit</a><button type="button" className="ib3" aria-label={`Delete ${name}`} onClick={actions.onDelete}><i className="mi dlx">delete_outline</i></button></>}</div>;
    if (kind === 'saving') return <div className="hd"><b>{name}</b><StatePill state="Saving" /><span className="f" /><span className="hint">Kill is available if the shutdown takes longer than normal</span>{log}<button type="button" className="b2 off" disabled>Stop</button><button type="button" className="b2 warn off" disabled onClick={actions.onKill}><i className="mi">dangerous</i>Kill</button></div>;
    return <div className="hd"><b>{name}</b><StatePill state={kind === 'running' ? 'Running' : 'Launching'} /><span className="f" />{log}<button type="button" className="b2" onClick={actions.onStop}>Stop</button></div>;
}

export function ServerDetail({ spec, actions }: { spec: ServersView; actions: ServerActions }) {
    const kind = spec.detail ?? 'running';
    const locked = spec.control === 'disabled';
    const [result, setResult] = useState(spec.result);
    const block = result ? <LaunchResultBlock result={result} onDismiss={() => setResult(undefined)} /> : null;
    if (kind === 'offline') return <div className="pn sdt"><DetailHead kind={kind} locked={locked} actions={actions} /><div className="sec2"><h4>Launch</h4></div><div className="ddw"><MissionPicker value={spec.mission ?? defaultMission} disabled={locked} startOpen={spec.picker === 'open'} onLaunch={actions.onLaunch} /></div>{block}<div className="sec2"><h4>Settings</h4></div><Tiles tiles={offlineTiles} /><Mods /></div>;
    const tiles = kind === 'running' ? mainTiles : kind === 'saving' ? savingTiles : launchingTiles;
    return <div className="pn sdt"><DetailHead kind={kind} locked={locked} actions={actions} />{block}<Tiles tiles={tiles} />{kind === 'running' ? <Players /> : null}<Mods /><Lock /></div>;
}

export function ServersBody({ spec, actions: outer, onRetry, compact = false }: { spec: ServersView; actions: ServerActions; onRetry: () => void; compact?: boolean }) {
    const [confirm, setConfirm] = useState(spec.confirm);
    const [edit, setEdit] = useState(spec.edit);
    const actions = { ...outer, onStop: () => setConfirm('stop'), onDelete: () => setConfirm('delete') };
    const name = edit === 'edit' ? 'RC' : names[spec.detail ?? 'running'];
    const editor = edit ? <ServerEditor draft={edit === 'add' ? newServer : rcServerDraft} isNew={edit === 'add'} onCancel={() => setEdit(undefined)} onSave={() => setEdit(undefined)} onDelete={() => setConfirm('delete')} /> : null;
    const close = () => setConfirm(undefined);
    const dialog = confirm ? <ConfirmDialog confirm={confirm === 'stop' ? stopServer(name, 24) : deleteServer(name)} onCancel={close} onConfirm={() => { close(); (confirm === 'stop' ? outer.onStop : outer.onDelete)(); }} /> : null;
    if (spec.view === 'failed') return <div className="p1body"><LoadFailed classes={{ root: 'pf', icon: 'mi', actions: 'r' }} title="The servers did not load" detail="Your connection or the API did not answer" actions={<><button type="button" className="bt s" style={{ height: 36, borderRadius: 6 }} onClick={() => window.location.reload()}>Reload the page</button><button type="button" className="bt p" style={{ height: 36, borderRadius: 6 }} onClick={onRetry}>Try again</button></>} /></div>;
    if (spec.view === 'log') return <div className="p1body"><div className="rel"><ServerLog onStop={actions.onStop} />{dialog}</div></div>;
    const toolbar = <ServerToolbar control={spec.control ?? 'on'} killCount={spec.view === 'empty' ? 0 : 5} onKillAll={actions.onKill} onUpload={() => {}} />;
    if (spec.view === 'drop') return <div className="p1body"><div className="rel"><div className="sv">{toolbar}<div className="drop"><i className="mi">upload_file</i><b>Drop missions to upload them</b><span>Only .pbo files upload. Up to 50 MB in total</span></div></div></div></div>;
    if (spec.view === 'empty') return <div className="p1body"><div className="rel"><div className="sv">{toolbar}<div className="sld8"><ServerList rows={[]} /><div className="pn sdt emp"><div className="emp8"><i className="mi">dns</i><b>No game servers yet</b><span>Add a server to launch missions on it</span></div></div></div></div></div></div>;
    const locked = spec.control === 'disabled';
    return <div className="p1body"><div className="rel"><div className="sv">{toolbar}<div className="sld8">{compact ? <ServerPick selected={name} /> : <ServerList selected={edit === 'add' ? undefined : name} flag={spec.result ? (spec.result.failed ? 'error' : 'warning') : undefined} add={!locked} handles={!locked} />}{editor ?? <ServerDetail spec={spec} actions={actions} />}</div></div>{dialog}</div></div>;
}
