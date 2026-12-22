import { useState } from 'react';
import { useServerForm, type EditorProps } from './ops-servers-edit';
import { newServer, rcServerDraft } from './ops-servers-edit-fixture';
import { defaultMission, mainTiles, offlineTiles } from './ops-servers-fixture';
import { ServerControl, LaunchResultBlock, Lock, Mods, Players, ServerList, StatePill, Tiles } from './ops-servers-list';
import { LogLines, Minimap, StepButton, logDownload, useLogSearch, useLogToggles } from './ops-servers-log';
import { Segments } from './ops-servers-edit';
import { logSources, tappedLine } from './ops-servers-log-fixture';
import type { ServerActions, ServersView } from './ops-servers-page';
import { MissionPicker } from './ops-servers-picker';

const route = (id: string) => `/ops/servers/${id}`;

export function PhoneServers({ actions }: { actions: ServerActions }) {
    const [on, setOn] = useState(true);
    return <div className="qo"><div className="ph4"><div className="mtb"><ServerControl on={on} onToggle={() => setOn(!on)}>Server control</ServerControl></div><div className="ctl2"><button type="button" className="b2 warn" onClick={actions.onKill}><i className="mi">dangerous</i>Kill 5 Arma instances</button><button type="button" className="b2"><i className="mi">upload</i>Upload missions</button></div><ServerList /></div></div>;
}

export function PhoneServer({ spec, actions }: { spec: ServersView; actions: ServerActions }) {
    const offline = spec.detail === 'offline';
    const [result, setResult] = useState(spec.result);
    const name = offline ? 'Quaternary' : 'Main';
    const log = <a className="b2" href={route('Mobile-96-Phone-Server-log')}><i className="mi">description</i>Server log</a>;
    const acts = offline
        ? <div className="acts">{log}<a className="b2" href={route('Mobile-97-Phone-Edit-server')}><i className="mi">edit</i>Edit</a><button type="button" className="b3" style={{ flex: '0 0 auto' }} aria-label={`Delete ${name}`} onClick={actions.onDelete}><i className="mi dlx">delete_outline</i></button></div>
        : <div className="acts">{log}<button type="button" className="b2" onClick={actions.onStop}>Stop</button></div>;
    const body = offline
        ? <><div className="sec2"><h4>Launch</h4></div><MissionPicker value={spec.mission ?? defaultMission} disabled={false} onLaunch={actions.onLaunch} />{result ? <LaunchResultBlock result={result} onDismiss={() => setResult(undefined)} /> : null}<div className="sec2"><h4>Settings</h4></div><Tiles tiles={offlineTiles} /><Mods /></>
        : <><Tiles tiles={mainTiles} /><Players shown={8} /><Mods /><Lock /></>;
    return <div className="qo"><div className="pd4"><a className="bk4" href={route('Mobile-92-Phone-Servers')}><i className="mi">arrow_back</i>Servers</a><div className="hd"><b>{name}</b><span className="f" /><StatePill state={offline ? 'Offline' : 'Running'} /></div>{acts}{body}</div></div>;
}

export function PhoneLog({ actions }: { actions: ServerActions }) {
    const [source, setSource] = useState(logSources[0]);
    const { search, setQuery, step } = useLogSearch();
    const { on, toggle } = useLogToggles();
    const [tapped, setTapped] = useState<number | undefined>(tappedLine);
    return <div className="qo"><div className="pd4"><a className="bk4" href={route('Mobile-93-Phone-Server')}><i className="mi">arrow_back</i>Main</a><div className="hd"><b>Main</b><StatePill state="Running" /><span className="f" /><button type="button" className="b2" onClick={actions.onStop}>Stop</button></div><div className="plg">
        <div className="r"><Segments label="Log source" options={logSources} value={source} onChange={setSource} /><span className="f" />{toggle('times', 'schedule', 'Times')}{toggle('follow', 'vertical_align_bottom', 'Follow')}<a className="ib3" href={logDownload} download="Main.log" aria-label="Download the log"><i className="mi">download</i></a></div>
        <div className="r"><div className="q"><i className="mi">search</i><input aria-label="Search the log" value={search.query} onChange={event => setQuery(event.target.value)} /><small>{search.hits.length ? `${search.current + 1} of ${search.hits.length}` : 'No matches'}</small></div><StepButton up onStep={step} /><StepButton up={false} onStep={step} /></div>
        <div className="r">{toggle('level', 'tune', 'Level · 2')}{toggle('components', 'category', 'Components')}{toggle('mods', 'extension', 'Mods')}</div>
        <div className="lgb"><LogLines search={search} tapped={tapped} onTap={n => setTapped(n === tapped ? undefined : n)} times={on.times} /><Minimap /></div>
    </div></div></div>;
}

export function PhoneEditor({ draft, isNew, onCancel, onSave }: EditorProps) {
    const { settings, modsHead, modsTable, save, cancel } = useServerForm(draft, isNew, onSave, onCancel, false);
    return <div className="qo"><div className="ft4">{cancel}{save}</div><div className="pd4 ef" role="form" aria-label={isNew ? 'New server' : `Edit ${draft.name}`}><a className="bk4" href={route('Mobile-92-Phone-Servers')}><i className="mi">arrow_back</i>Servers</a><div className="hd"><b>{isNew ? 'New server' : draft.name}</b><span className="f" />{isNew ? null : <StatePill state="Offline" />}</div><div className="mh2 one"><h4>Settings</h4></div>{settings}{modsHead}<div className="mbox">{modsTable}</div></div></div>;
}

export function PhoneServersBody({ spec, actions }: { spec: ServersView; actions: ServerActions }) {
    if (spec.edit) return <PhoneEditor draft={spec.edit === 'add' ? newServer : rcServerDraft} isNew={spec.edit === 'add'} onCancel={() => {}} onSave={() => {}} onDelete={actions.onDelete} />;
    if (spec.view === 'log') return <PhoneLog actions={actions} />;
    if (spec.view === 'detail') return <PhoneServer spec={spec} actions={actions} />;
    return <PhoneServers actions={actions} />;
}
