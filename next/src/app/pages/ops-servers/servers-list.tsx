import { BusyButton } from '../../../ui/busy-button';
import { useState, type CSSProperties, type DragEvent, type KeyboardEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { serverState, stateColour, type GameServer, type ServerState } from './servers-model';

export type LaunchFlag = 'error' | 'warning';

const colour = (state: ServerState) => ({ '--c': stateColour(state) }) as CSSProperties;

export function toggleKeys(toggle: () => void) {
    return (event: KeyboardEvent) => {
        if (event.key === ' ' || event.key === 'Enter') {
            event.preventDefault();
            toggle();
        }
    };
}

export function Switch({ on, onToggle, children, label, disabled = false }: { on: boolean; onToggle: () => void; children?: ReactNode; label: string; disabled?: boolean }) {
    const toggle = () => { if (!disabled) onToggle(); };
    return <span className={on ? 'swt' : 'swt offs'} role="switch" aria-checked={on} aria-label={label} aria-disabled={disabled} tabIndex={0} onClick={toggle} onKeyDown={toggleKeys(toggle)}><i />{children}</span>;
}

export function StatePill({ state }: { state: ServerState }) {
    return <span className="stp" style={colour(state)}><i />{state}</span>;
}

export const serverLink = (id: string) => `?server=${encodeURIComponent(id)}`;

function RowName({ server, flag }: { server: GameServer; flag?: LaunchFlag }) {
    const state = serverState(server);
    const status = state === 'Offline' ? <span className="sw8 off">Offline</span> : <span className="sw8" style={colour(state)}>{state}</span>;
    return <span className="nm8"><b>{server.name}{flag ?
        <i className={`mi ic ${flag}`} aria-label={flag === 'error' ? 'Last launch failed' : 'Last launch had warnings'}>
        {flag === 'error' ? 'error_outline' : 'report_problem'}</i> : null}</b>{status}</span>;
}

export function ServerList({ servers, selected, flags, admin, onMove }: { servers: GameServer[]; selected?: string; flags: Record<string, LaunchFlag>; admin: boolean; onMove: (from: number, to: number) => void }) {
    const [dragging, setDragging] = useState<number | null>(null);
    const [over, setOver] = useState<number | null>(null);
    const drop = (index: number) => (event: DragEvent) => {
        event.preventDefault();
        if (dragging !== null && dragging !== index) onMove(dragging, index);
        setDragging(null);
        setOver(null);
    };
    return <div className="pn sl8 outlined list-rows" data-testid="server-list">
        {admin ? <div className="add10"><Link to="?add=1"><i className="mi">add</i>Add server</Link></div> : null}
        {servers.map((server, index) => <Link className={['lrow s56', server.id === selected ? 'on' : '', over === index ? 'dragover' : ''].filter(Boolean).join(' ')}
            to={serverLink(server.id)} key={server.id} aria-current={server.id === selected ? 'true' : undefined}
            draggable={admin} onDragStart={event => { if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'; setDragging(index); }}
                onDragOver={event => { if (dragging !== null) { event.preventDefault(); setOver(index); } }}
                onDragEnd={() => { setDragging(null); setOver(null); }} onDrop={drop(index)}>
            {admin ? <span className="hdl" aria-hidden="true"><i className="mi">drag_indicator</i></span> : null}<RowName server={server} flag={flags[server.id]} />
        </Link>)}
    </div>;
}

export function ServerPick({ servers, selected, admin }: { servers: GameServer[]; selected: GameServer; admin: boolean }) {
    const [open, setOpen] = useState(false);
    const state = serverState(selected);
    const running = servers.filter(server => serverState(server) !== 'Offline').length;
    const status = state === 'Offline' ? undefined : <span className="sw8" style={colour(state)}>{state}</span>;
    const menu = open ? <div className="dd" role="menu" aria-label="Server" style={{ left: 0, right: 0, top: 52 }}>
        {servers.map(server => <Link className={server.id === selected.id ? 'o on' : 'o'} role="menuitem" to={serverLink(server.id)} key={server.id}
        onClick={() => setOpen(false)}><b>{server.name}</b><span className="f" /><small>{serverState(server)}</small></Link>)}</div> : null;
    return <div className="pk8" style={{ position: 'relative' }}><button type="button" className="sel" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="lb">Server</span><b>{selected.name}</b>{status}<span className="f" /><small>{state === 'Offline' ? 'Offline' : `${running} of ${servers.length} running`}</small>
        <i className="mi">expand_more</i></button>{admin ? <Link className="add" to="?add=1"><i className="mi">add</i>Add server</Link> : null}
        {menu}</div>;
}

type ToolbarProps = {
    admin: boolean; canKillAll: boolean; canStopAll: boolean; stopping: boolean; killing: boolean; disabled: boolean; instanceCount: number; uploading: boolean; vertical?: boolean;
    onToggle: () => void; onStopAll: () => void; onKillAll: () => void; onUpload: () => void;
};

export function ServerToolbar({ admin, canKillAll, canStopAll, stopping, killing, disabled, instanceCount, uploading, onToggle, onStopAll, onKillAll, onUpload, vertical = false }: ToolbarProps) {
    const locked = disabled && !admin;
    const upload = <BusyButton busy={uploading} type="button" className={locked ? 'b2 off' : 'b2'} disabled={locked}
        onClick={onUpload}><i className="mi">upload</i>
        {uploading ? 'Uploading' : 'Upload missions'}</BusyButton>;
    const stop = canStopAll ? <BusyButton busy={stopping} type="button" className={locked ? 'b2 off' : 'b2'} disabled={locked} onClick={onStopAll}><i className="mi" aria-hidden="true">stop_circle</i>Stop all</BusyButton> : null;
    const kill = canKillAll && instanceCount > 0 ? <BusyButton busy={killing} type="button" className="b2 warn" onClick={onKillAll}><i className="mi">dangerous</i>{`Kill ${instanceCount} Arma instance${instanceCount === 1 ? '' : 's'}`}</BusyButton> : null;
    const control = admin ? <Switch on={!disabled} label="Server control" onToggle={onToggle}>Server control</Switch> : disabled ? <span className="ctl"><i className="mi">lock</i>Server control has been disabled by an admin</span> : null;
    if (vertical) return <><div className="mtb">{control}</div>{stop || kill || !locked ? <div className="ctl2">{stop}{kill}{upload}</div> : null}</>;
    return <div className="mtb server-tools">{control}<span className="f" />{stop}{kill}{upload}</div>;
}
