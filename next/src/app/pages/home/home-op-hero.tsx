import { Link } from 'react-router-dom';
import { teamspeakUrl } from './home-data';
import { HeroFrame, useNow } from './home-hero';
import { countdown, formatDay, formatTime, type ScheduledOp } from './home-schedule';

function Meta({ op, phone }: { op: ScheduledOp; phone: boolean }) {
    const when = op.launchedAt ? <><b>Started</b> · {formatTime(op.launchedAt)}</> : <><b>{formatDay(op.start)}</b> · {formatTime(op.start)}</>;
    if (phone) return <><div className="meta">{when}{op.map ? <> · {op.map}</> : null}</div>{op.server ? <div className="meta app-meta-line">{op.server}</div> : null}</>;
    return <div className="meta"><span>{when}</span>{op.map ? <span>{op.map}</span> : null}{op.server ? <span>{op.server}</span> : null}</div>;
}

export function OpHero({ op, phone }: { op: ScheduledOp; phone: boolean }) {
    const now = useNow();
    const { launchedAt } = op;
    const operation = op.operation ? ` · Operation ${op.operation}` : '';
    const kicker = launchedAt ? `Live now${operation}` : phone ? `Next main op · ${countdown(now, op.start)}` : `Next main op${operation}`;
    return <HeroFrame phone={phone}>
        <div className="k">{kicker}</div>
        <h1>{op.title}</h1>
        <Meta op={op} phone={phone} />
        <div className="cta">{launchedAt ? <a className="btn" href={teamspeakUrl}>Join TeamSpeak</a> : op.hasWarno ? <Link className="btn" to={op.warnoPath}>Read the WARNO</Link> : null}</div>
        {phone ? null : <div className={launchedAt ? 'cd live' : 'cd'} data-testid="countdown">{launchedAt ? <b><i />Live</b> : <b>{countdown(now, op.start)}</b>}<span className="k">{launchedAt ? `${countdown(launchedAt, now)} in` : 'until start'}</span></div>}
    </HeroFrame>;
}

export function LiveBanner({ title, launchedAt, online }: { title: string; launchedAt: Date; online: number | null }) {
    const started = `Started ${formatTime(launchedAt)}`;
    return <section className="lb" aria-label="Live operation"><i /><b>{title} is live</b><span>{online == null ? started : `${started} · ${online} on TeamSpeak`}</span><span className="f" /><a className="btn sm" href={teamspeakUrl}>Join TeamSpeak</a></section>;
}
