import { Fragment } from 'react';
import { useApiQuery } from '../../query';
import { assignedCallsign, enlisted, longDate, parentUnit, postings, rankSteps, serviceEvents, serviceLength, timeInRank, type ProfileAccount } from './profile-data';

function Pairs({ values, className }: { values: [string, string | null | undefined][]; className: string }) {
    const shown = values.filter(([, value]) => !!value);
    if (!shown.length) return null;
    return <dl className={className}>{shown.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}

export function CurrentPosting({ account, now }: { account: ProfileAccount; now: Date }) {
    const since = enlisted(account.serviceRecord);
    const units = useApiQuery<{ name: string; callsign?: string | null }[]>(account.unitAssignment ? `/units?${new URLSearchParams({ accountId: account.id })}` : null);
    const callsign = !account.unitAssignment ? null : units.isError ? 'Callsign did not load' : units.isPending ? 'Loading callsign' : assignedCallsign(units.data, account.unitAssignment);
    return <section className="pn rs" aria-labelledby="posting-title">
        <h2 id="posting-title">Current posting</h2>
        <div className="post"><Pairs className="pdl" values={[['Unit', account.unitAssignment], ['Parent', parentUnit(account.serviceRecord, account.unitAssignment)], ['Callsign', callsign], ['Rank', account.rank], ['Role', account.roleAssignment]]} /></div>
        <Pairs className="pdl pfx" values={[['Enlisted', since ? longDate(since) : null], ['Service', since ? serviceLength(since, now) : null]]} />
    </section>;
}

export function RankCard({ account, detailed, now }: { account: ProfileAccount; detailed: boolean; now: Date }) {
    const steps = rankSteps(account.serviceRecord, account.rank);
    const moves = postings(account.serviceRecord);
    const inRank = timeInRank(account.serviceRecord, now);
    if (!steps.length && !moves.length) return null;
    return <section className="pn rs" aria-labelledby="rank-title">
        <h2 id="rank-title">Rank and postings</h2>
        {steps.length ? <div className="rl"><ol className="rkl">{steps.map((step, index) => <li className={step.current ? 'rk cur' : 'rk'} key={`${step.rank}-${index}`}><span className="dot" /><b>{step.rank}</b><em>{step.date}</em></li>)}</ol></div> : null}
        {inRank ? <div className="tsub">{`Time in rank: ${inRank}`}</div> : null}
        {moves.length ? <ol className="trl">{moves.map((move, index) => <li className={move.current ? 'lrow s56 pt cur' : 'lrow s56 pt'} key={`${move.unit}-${index}`}><div className="tx"><b>{move.unit}</b>{detailed ? <span>{move.range}</span> : null}</div></li>)}</ol> : null}
    </section>;
}

export function ServiceHistory({ account, detailed }: { account: ProfileAccount; detailed: boolean }) {
    const events = serviceEvents(account.serviceRecord);
    return <section className="pn rs" aria-labelledby="history-title">
        <h2 id="history-title">Service history</h2>
        {events.length ? <div className="tlh">{events.map((event, index) => <Fragment key={`${event.timestamp}-${index}`}>
            {event.year !== events[index - 1]?.year ? <div className="yr">{event.year}</div> : null}
            <div className={`ev ${event.kind}`}><i aria-hidden="true">{event.icon}</i><div className="tx"><b>{event.title}</b>{detailed && event.detail ? <span>{event.detail}</span> : null}</div><em>{event.date}</em></div>
        </Fragment>)}</div> : <p className="emp">No service history yet</p>}
    </section>;
}
