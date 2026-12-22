import { Link } from 'react-router-dom';
import { teamspeakUrl } from './home-data';
import { HeroFrame, useNow } from './home-hero';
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

export function OpHero({ op, phone }: { op: ScheduledOp; phone: boolean }) {
    const now = useNow();
    const { launchedAt } = op;
    const operation = op.operation ? ` · Operation ${op.operation}` : '';
    const kicker = launchedAt ? `Live now${operation}` : phone ? `Next main op · ${countdown(now, op.start)}` : `Next main op${operation}`;
    const corner = phone ? null : <div className={launchedAt ? 'cd live' : 'cd'} data-testid="countdown">
        {launchedAt ? <b><i />Live</b> : <b>{countdown(now, op.start)}</b>}
        <span className="k">{launchedAt ? `${countdown(launchedAt, now)} in` : 'until start'}</span>
    </div>;
    return <HeroFrame phone={phone} corner={corner} ao={op.ao} tone="main">
        <div className="k">{kicker}</div>
        <h1>{op.title}</h1>
        <Meta op={op} phone={phone} />
        <div className="cta">{launchedAt ? <a className="btn" href={teamspeakUrl}>Join TeamSpeak</a> : op.hasWarno ? <Link className="btn" to={op.warnoPath}>Read the WARNO</Link> : null}</div>
    </HeroFrame>;
}

export function LiveBanner({ title, launchedAt, online }: { title: string; launchedAt: Date; online: number | null }) {
    const started = `Started ${formatTime(launchedAt)}`;
    return <section className="lb" aria-label="Live operation">
        <i /><b>{title} is live</b>
        <span>{online == null ? started : `${started} · ${online} on TeamSpeak`}</span>
        <span className="f" /><a className="btn sm" href={teamspeakUrl}>Join TeamSpeak</a>
    </section>;
}
