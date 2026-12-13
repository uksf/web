import { home, teams } from '../home-fixture';
import { type HomeSpec } from '../home-boards';
import { Button } from './home-button';

export function Community({ spec }: { spec: HomeSpec }) {
    return <><div className="pn cm"><div className="cr"><span className="ci">forum</span><span className="cn"><b>Discord</b><small>{home.discord} online</small></span><Button quiet>Open</Button></div></div><div className="pn cm"><div className="cr"><span className="ci">headset_mic</span><span className="cn"><b>TeamSpeak</b><small>{spec.teamspeak ? `${home.teamSpeak} online` : 'Nobody on'}</small></span><Button quiet>Join</Button></div>{spec.teamspeak ? <div className="tgs"><div className="ta-split">{teams.map(([title, ...names]) => <div className="tg" key={title}><small>{title}</small>{names.map(name => <span key={name}>{name}</span>)}</div>)}</div></div> : <div className="tgs" />}</div></>;
}
