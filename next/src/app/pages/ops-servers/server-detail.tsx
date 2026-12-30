import { BusyButton } from '../../../ui/busy-button';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useApiQuery } from '../../query';
import { MissionPicker } from './mission-picker';
import { environmentName, isOffline, isStopping, killAllowed, serverOption, serverState, uptime, type GameServer, type Mission, type ValidationReport } from './servers-model';
import { StatePill, serverLink } from './servers-list';

export type ServerAction = 'launch' | 'stop' | 'kill' | 'delete';
export type LaunchResult = { failed: boolean; title: string; summary: string; problems: ValidationReport[] };

export type DetailActions = { onStop: () => void; onKill: () => void; onDelete: () => void; onLaunch: () => void; onMission: (mission: Mission) => void; onDismiss: () => void };
export type DetailProps = { server: GameServer; missions: Mission[]; mission: Mission | null; result?: LaunchResult;
    admin: boolean; canEditMods: boolean; locked: boolean; running?: ServerAction; now: number; phone?: boolean; actions: DetailActions };

const hidden = (value: string) => <span data-feedback-secret>{'•'.repeat(Math.max(8, Math.min(value.length, 12)))}</span>;

function LaunchedBy({ id }: { id: string }) {
    const name = useApiQuery<string>(id === 'Scheduler' ? null : `/displayName/${encodeURIComponent(id)}`);
    return <>{id === 'Scheduler' ? 'Auto-launch' : name.data || '…'}</>;
}

export function Tiles({ tiles }: { tiles: [string, ReactNode][] }) {
    return <div className="tiles">{tiles.map(([label, value]) => <div className="tile" key={label}><small>{label}</small><b>{value}</b></div>)}</div>;
}

function serverTiles(server: GameServer, now: number): [string, ReactNode][] {
    const env = environmentName(server.environment);
    const ports = `${server.port} · API ${server.apiPort}`;
    const launched: [string, ReactNode][] = server.launchedBy ? [['Launched by', <LaunchedBy id={server.launchedBy} />]] : [];
    if (isOffline(server)) return [['Port', String(server.port)], ['API port', String(server.apiPort)],
        ['Headless clients', String(server.numberHeadlessClients)], ['Profile name', server.profileName], ['Environment', env],
        ['Run alone', server.serverOption === serverOption.runAlone ? 'Yes' : 'No'], ['Server password', hidden(server.password ?? '')],
        ['Admin password', hidden(server.adminPassword ?? '')]];
    const mission: [string, ReactNode][] = server.status.mission ? [['Map', server.status.map ?? ''], ['Mission', server.status.mission]] : [];
    if (!server.status.startedAt) return [...mission, ...launched, ['Headless clients', String(server.numberHeadlessClients)], ['Environment', env], ['Ports', ports]];
    return [...mission, ['Players', `${server.status.players.length} of ${server.status.maxPlayers ?? '?'}`],
        ['Uptime', uptime(server, now)], ...launched, ['Headless clients', String(server.numberHeadlessClients)],
        ['Environment', env], ['Ports', ports]];
}

export function Mods({ server }: { server: GameServer }) {
    return <><div className="sec2"><h4>Mods</h4><small>{`${server.mods.length} loaded by all, ${server.serverMods.length} server only`}</small><span className="f" /></div>
        <div className="mtags">{server.mods.map(mod => <span className="tg" key={mod.path}>{mod.name}</span>)}
        {server.serverMods.map(mod => <span className="tg srv" key={mod.path}>{`${mod.name} · server only`}</span>)}</div></>;
}

export function Players({ server, shown }: { server: GameServer; shown: number }) {
    const players = server.status.players;
    if (!server.status.startedAt) return null;
    return <><div className="sec2"><h4>Players</h4><small>{`${players.length} on the server`}</small></div>
        {players.length ? <div className="plist">{players.slice(0, shown).map(name => <span className="tg" key={name}>{name}</span>)}
        {players.length > shown ? <span className="tg">{`${players.length - shown} more`}</span> : null}</div> : null}</>;
}

export const Lock = () => <div className="lock"><i className="mi">lock</i>Stop the server to change its settings or mods</div>;

export function LaunchResultBlock({ result, onDismiss }: { result: LaunchResult; onDismiss: () => void }) {
    return <div className={result.failed ? 'll4' : 'll4 amber'} role={result.failed ? 'alert' : 'status'}>
        <div className="lt"><i className="mi">{result.failed ? 'error' : 'warning'}</i>{result.title}
        <span className="f" /><button type="button" className="b2 sm" onClick={onDismiss}>Dismiss</button></div>
        <div className="lm">{result.summary}</div>
        <div className="rr">{result.problems.map((problem, index) => <div className={problem.error ? 'error' : 'warning'} key={index}>
        <i className="mi">{problem.error ? 'error' : 'warning'}</i><b data-feedback-secret>{problem.title}</b><span data-feedback-secret>{problem.detail}</span></div>)}</div></div>;
}

export function HeadActions({ server, admin, canEditMods, locked, running, now, actions }: Omit<DetailProps, 'missions' | 'mission' | 'result'>) {
    const log = <Link className="b2" to={`?log=${encodeURIComponent(server.id)}`}><i className="mi">description</i>Server log</Link>;
    if (isOffline(server)) return <>{log}
        {admin || canEditMods ? <Link className="b2" to={`${serverLink(server.id)}&edit=1`}><i className="mi">edit</i>Edit</Link> : null}
        {admin ? <BusyButton busy={!!running} spin={running === 'delete'} type="button" className="ib3 icb lg"
            aria-label={`Delete ${server.name}`} onClick={actions.onDelete} data-tip="Delete"><i className="mi dlx">delete_outline</i></BusyButton> : null}</>;
    if (isStopping(server)) {
        const allowed = killAllowed(server, now);
        return <>{admin && !allowed ? <span className="hint">Kill is available if the shutdown takes longer than normal</span> : null}
            {log}<button type="button" className="b2 off" disabled>Stop</button>
            {admin ? <BusyButton busy={!!running} spin={running === 'kill'} type="button" className={allowed && !locked && (!running || running === 'kill') ? 'b2 warn' : 'b2 warn off'} disabled={!allowed || locked}
            onClick={actions.onKill}><i className="mi">dangerous</i>Kill</BusyButton> : null}</>;
    }
    return <>{log}<BusyButton busy={!!running} spin={running === 'stop'} type="button" className={locked || (running && running !== 'stop') ? 'b2 off' : 'b2'} disabled={locked} onClick={actions.onStop}>Stop</BusyButton></>;
}

export function DetailBody({ server, missions, mission, result, locked, running, now, phone = false, actions }: DetailProps) {
    const block = result ? <LaunchResultBlock result={result} onDismiss={actions.onDismiss} /> : null;
    if (isOffline(server)) return <><div className="sec2"><h4>Launch</h4></div>
        <div className="ddw"><MissionPicker missions={missions} value={mission} disabled={locked} pending={!!running} launching={running === 'launch'} onChange={actions.onMission} onLaunch={actions.onLaunch} /></div>
        {block}<div className="sec2"><h4>Settings</h4></div><Tiles tiles={serverTiles(server, now)} /><Mods server={server} /></>;
    return <>{block}<Tiles tiles={serverTiles(server, now)} /><Players server={server} shown={phone ? 8 : 12} /><Mods server={server} /><Lock /></>;
}

export function ServerDetail(props: DetailProps) {
    const { server } = props;
    return <div className="pn sdt" data-testid="server-detail"><div className="hd"><b>{server.name}</b><StatePill state={serverState(server)} /><span className="f" /><HeadActions {...props} /></div><DetailBody {...props} /></div>;
}
