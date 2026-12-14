import { useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { mods, players, serverOnlyMods, servers, stateColour, type LaunchResult, type ServerRow, type ServerState } from './ops-servers-fixture';

const colour = (state: ServerState) => ({ '--c': stateColour[state] }) as CSSProperties;

export function toggleKeys(toggle: () => void) {
    return (event: KeyboardEvent) => {
        if (event.key === ' ' || event.key === 'Enter') {
            event.preventDefault();
            toggle();
        }
    };
}

export function ServerControl({ on, onToggle, children, label = 'Server control' }: { on: boolean; onToggle: () => void; children?: ReactNode; label?: string }) {
    return <span className={on ? 'swt' : 'swt offs'} role="switch" aria-checked={on} aria-label={label} tabIndex={0} onClick={onToggle} onKeyDown={toggleKeys(onToggle)}><i />{children}</span>;
}

export function ServerToolbar({ control, killCount, onKillAll, onUpload }: { control: 'on' | 'disabled'; killCount: number; onKillAll: () => void; onUpload: () => void }) {
    const [on, setOn] = useState(true);
    if (control === 'disabled') return <div className="mtb"><span className="ctl"><i className="mi">lock</i>Server control has been disabled by an admin</span><span className="f" /><button type="button" className="b2 off" disabled><i className="mi">upload</i>Upload missions</button></div>;
    return <div className="mtb"><ServerControl on={on} onToggle={() => setOn(!on)}>Server control</ServerControl><span className="f" />{killCount ? <button type="button" className="b2 warn" onClick={onKillAll}><i className="mi">dangerous</i>{`Kill ${killCount} Arma instances`}</button> : null}<button type="button" className="b2" onClick={onUpload}><i className="mi">upload</i>Upload missions</button></div>;
}

export type LaunchFlag = 'error' | 'warning';

function ServerName({ server, flag }: { server: ServerRow; flag?: LaunchFlag }) {
    if (flag) return <><b>{server.name}</b><i className={`io ic ${flag}`}>{flag === 'error' ? 'error_outline' : 'report_problem'}</i>{server.state === 'Launching' ? <i className="io ic" style={colour(server.state)}>sync</i> : null}</>;
    return <span className="nm8"><b>{server.name}</b>{server.state === 'Offline' ? <span className="sw8 off">Offline</span> : <span className="sw8" style={colour(server.state)}>{server.state}</span>}</span>;
}

export function ServerList({ selected, flag, rows = servers, add = true, handles = true }: { selected?: string; flag?: LaunchFlag; rows?: ServerRow[]; add?: boolean; handles?: boolean }) {
    return <div className="pn sl8 outlined">{add ? <div className="add10"><a href="/ops/servers/Ops-18-Add-server"><i className="mi">add</i>Add server</a></div> : null}{rows.map(server => <a className={server.name === selected ? 'on' : ''} href={server.href ?? `#server-${server.name}`} key={server.name}>{handles ? <span className="hdl"><i className="mi">drag_indicator</i></span> : null}<ServerName server={server} flag={server.name === selected ? flag : undefined} /></a>)}</div>;
}

export function StatePill({ state }: { state: ServerState }) {
    return <span className="stp" style={colour(state)}><i />{state}</span>;
}

export function Tiles({ tiles }: { tiles: [string, string][] }) {
    return <div className="tiles">{tiles.map(([label, value]) => <div className="tile" key={label}><small>{label}</small><b>{value}</b></div>)}</div>;
}

export function Mods() {
    return <><div className="sec2"><h4>Mods</h4><small>{`${mods.length + 1} loaded by all, ${serverOnlyMods.length} server only`}</small><span className="f" /></div><div className="mtags">{mods.map(mod => <span className="tg" key={mod}>{mod}</span>)}{serverOnlyMods.map(mod => <span className="tg srv" key={mod}>{`${mod} · server only`}</span>)}</div></>;
}

const playerCount = 24;

export function Players({ shown = 12 }: { shown?: number }) {
    return <><div className="sec2"><h4>Players</h4><small>{`${playerCount} on the server`}</small></div><div className="plist">{players.slice(0, shown).map(name => <span className="tg" key={name}>{name}</span>)}<span className="tg">{`${playerCount - shown} more`}</span></div></>;
}

export const Lock = () => <div className="lock"><i className="mi">lock</i>Stop the server to change its settings or mods</div>;

export function LaunchResultBlock({ result, onDismiss }: { result: LaunchResult; onDismiss: () => void }) {
    return <div className={result.failed ? 'll4 ' : 'll4 amber'}><div className="lt"><i className="mi">{result.failed ? 'error' : 'warning'}</i>{result.title}<span className="f" /><button type="button" className="b2 sm" onClick={onDismiss}>Dismiss</button></div><div className="lm">{result.summary}</div><div className="rr">{result.problems.map(problem => <div className={problem.level} key={problem.title}><i className="mi">{problem.level}</i><b>{problem.title}</b><span>{problem.detail}</span></div>)}</div></div>;
}

const anchor = { position: 'relative' } as CSSProperties;

export type PickItem = { key: string; label: string; note: string; href: string };

export function Picker({ label, title, status, summary, items, add }: { label: string; title: string; status?: ReactNode; summary: string; items: PickItem[]; add: ReactNode }) {
    const [open, setOpen] = useState(false);
    const menu = open ? <div className="dd" role="menu" aria-label={label} style={{ right: 0, top: 52 }}>{items.map(item => <a className={item.label === title ? 'o on' : 'o'} role="menuitem" href={item.href} key={item.key}><b>{item.label}</b><span className="f" /><small>{item.note}</small></a>)}</div> : null;
    return <div className="pk8" style={open ? anchor : undefined}><button type="button" className="sel" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}><span className="lb">{label}</span><b>{title}</b>{status}<span className="f" /><small>{summary}</small><i className="mi">expand_more</i></button>{add}{menu}</div>;
}

export function ServerPick({ selected }: { selected: string }) {
    const server = servers.find(row => row.name === selected) ?? servers[0];
    const running = servers.filter(row => row.state === 'Running' || row.state === 'Launching' || row.state === 'Saving').length;
    const status = server.state === 'Offline' ? undefined : <span className="sw8" style={colour(server.state)}>{server.state}</span>;
    const items = servers.map(row => ({ key: row.name, label: row.name, note: row.state, href: row.href ?? `#server-${row.name}` }));
    return <Picker label="Server" title={server.name} status={status} summary={server.state === 'Offline' ? 'Offline' : `${running} of ${servers.length} running`} items={items} add={<a className="add" href="/ops/servers/Ops-18-Add-server"><i className="mi">add</i>Add server</a>} />;
}
