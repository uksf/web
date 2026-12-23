import { Link } from 'react-router-dom';
import { teamspeakUrl } from './home-data';
import { useNow, type HeroFrameProps } from './home-hero';
import { countdown, formatDay, formatTime, type ScheduledOp } from './home-schedule';

function area({ map, ao }: ScheduledOp): string {
    const terrain = map || ao?.terrain || '';
    return ao && ao.source !== 4 && ao.name ? [`AO ${ao.name}`, terrain].filter(Boolean).join(', ') : terrain;
}

function Meta({ op, phone }: { op: ScheduledOp; phone: boolean }) {
    const place = area(op);
    const when = op.launchedAt ? <><b>Started</b> · {formatTime(op.launchedAt)}</> : <><b>{formatDay(op.start)}</b> · {formatTime(op.start)}</>;
    const phoneWhen = op.launchedAt ? <>Started · <b>{formatTime(op.launchedAt)}</b></> : <>{formatDay(op.start)} · <b>{formatTime(op.start)}</b></>;
    if (phone) return <><div className="meta">{phoneWhen}{place ? <> · {place}</> : null}</div>{op.server ? <div className="meta app-meta-line">{op.server}</div> : null}</>;
    return <div className="meta"><span>{when}</span>{place ? <span>{place}</span> : null}{op.server ? <span className="app-server">{op.server}</span> : null}</div>;
}

function Corner({ op }: { op: ScheduledOp }) {
    const now = useNow();
    const { launchedAt } = op;
    return <div className={launchedAt ? 'cd live' : 'cd'} data-testid="countdown">
        {launchedAt ? <b><i />Live</b> : <b>{countdown(now, op.start)}</b>}
        <span className="k">{launchedAt ? `${countdown(launchedAt, now)} in` : 'until start'}</span>
    </div>;
}

function OpText({ op, phone }: { op: ScheduledOp; phone: boolean }) {
    const now = useNow();
    const { launchedAt } = op;
    const operation = op.operation ? ` · Operation ${op.operation}` : '';
    const kicker = launchedAt ? `Live now${operation}` : phone ? `Next main op · ${countdown(now, op.start)}` : `Next main op${operation}`;
    return <>
        <div className="k">{kicker}</div>
        <h1>{op.title}</h1>
        <Meta op={op} phone={phone} />
        <div className="cta">{launchedAt ? <a className="btn" href={teamspeakUrl}>Join TeamSpeak</a> : op.hasWarno ? <Link className="btn" to={op.warnoPath}>Read the WARNO</Link> : null}</div>
    </>;
}

export const opHero = (op: ScheduledOp, phone: boolean): HeroFrameProps => ({ phone, ao: op.ao, tone: 'main', corner: phone ? null : <Corner op={op} />, children: <OpText op={op} phone={phone} /> });

export function LiveBanner({ title, launchedAt, online }: { title: string; launchedAt: Date; online: number | null }) {
    const started = `Started ${formatTime(launchedAt)}`;
    return <section className="lb" aria-label="Live operation">
        <i /><b>{title} is live</b>
        <span>{online == null ? started : `${started} · ${online} on TeamSpeak`}</span>
        <span className="f" /><a className="btn sm" href={teamspeakUrl}>Join TeamSpeak</a>
    </section>;
}
