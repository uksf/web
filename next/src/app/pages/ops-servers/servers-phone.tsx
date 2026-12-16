import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { DetailBody, HeadActions, type DetailProps } from './server-detail';
import { serverState, type GameServer } from './servers-model';
import { ServerList, StatePill, type LaunchFlag } from './servers-list';

export function PhoneServers({ toolbar, servers, flags, admin, onMove }: { toolbar: ReactNode; servers: GameServer[]; flags: Record<string, LaunchFlag>; admin: boolean; onMove: (from: number, to: number) => void }) {
    return <div className="qo"><div className="ph4">{toolbar}
        {servers.length || admin ? <ServerList servers={servers} flags={flags} admin={admin} onMove={onMove} />
        : <div className="pn sdt emp"><div className="emp8"><i className="mi">dns</i><b>No game servers yet</b><span>An admin adds the game servers</span></div></div>}</div></div>;
}

export function PhoneServer(props: DetailProps) {
    const { server } = props;
    return <div className="qo" data-testid="server-detail"><div className="pd4"><Link className="bk4" to="?"><i className="mi">arrow_back</i>Servers</Link>
        <div className="hd"><b>{server.name}</b><span className="f" /><StatePill state={serverState(server)} /></div>
        <div className="acts"><HeadActions {...props} /></div><DetailBody {...props} /></div></div>;
}
