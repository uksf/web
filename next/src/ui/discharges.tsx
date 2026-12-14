import { useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { Pager, TextHost } from './loa-list';
import type { Viewer } from './loa-gantt';

export type Discharge = { date: string; rank: string; unit: string; role: string; requester: string; reason: string };
export type Discharged = { name: string; rejoins?: number; reinstated?: boolean; requested?: boolean; history?: Discharge[] };

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

function state(person: Discharged, phone: boolean): [string, string] {
    if (person.reinstated) return [phone ? 'Reinstated' : 'Has been reinstated once (Current Member)', 'var(--reinstated)'];
    if (person.requested) return [phone ? 'Request sent' : 'Reinstate request created', 'var(--late)'];
    const rejoins = person.rejoins ?? 0;
    if (!rejoins) return ['Cannot rejoin', 'var(--rejected)'];
    return [phone ? `${plural(rejoins, 'rejoin')} left` : `Can rejoin ${plural(rejoins, 'more time')}`, rejoins === 1 ? 'var(--late)' : 'var(--approved)'];
}

function History({ person, phone, viewer }: { person: Discharged; phone: boolean; viewer: Viewer }) {
    const rows = person.history ?? [];
    const actions = <div className="p1act"><a href="/profile/discharged" className="gd">View profile</a><span className="f" /><a href="/personnel/discharges/reinstate" className="gd">Reinstate</a></div>;
    if (phone) return <div className="p1dx">{rows.map(row => <div className="p1hc" key={row.date}><span className="k2">{row.date}</span><b>{`${row.rank}, ${row.unit}`}</b><span>{row.role}</span><span className="p1s">{`Requested by ${row.requester}`}</span>{viewer.seesReasons ? <p>{row.reason}</p> : null}</div>)}{actions}</div>;
    return <div className="p1dx"><div className="p1hr p1hh"><span>Date</span><span>Rank</span><span>Unit</span><span>Role</span><span>Discharge requester</span>{viewer.seesReasons ? <span>Reason</span> : null}</div>{rows.map(row => <div className="p1hr" key={row.date}><span className="k2">{row.date}</span><span>{row.rank}</span><span>{row.unit}</span><span>{row.role}</span><span>{row.requester}</span>{viewer.seesReasons ? <span className="p1why">{row.reason}</span> : null}</div>)}{actions}</div>;
}

export function Discharges({ people, phone, viewer, initialOpen }: { people: Discharged[]; phone: boolean; viewer: Viewer; initialOpen: string | null }) {
    const [open, setOpen] = useState(initialOpen);
    const [filter, setFilter] = useState('');
    const rows: ReactNode[] = [];
    const needle = filter.trim().toLowerCase();
    for (const person of people) {
        if (needle && !person.name.toLowerCase().includes(needle)) continue;
        const isOpen = open === person.name;
        const [label, colour] = state(person, phone);
        const toggle = () => setOpen(isOpen ? null : person.name);
        const key = (event: KeyboardEvent) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); toggle(); } };
        const count = person.history && !phone && isOpen ? <span className="k2">{plural(person.history.length, 'discharge')}</span> : null;
        rows.push(<div className={isOpen ? 'p1dr on' : 'p1dr'} role="button" tabIndex={0} aria-expanded={isOpen} onClick={toggle} onKeyDown={key} key={person.name}><span className="mi">{isOpen ? 'expand_less' : 'expand_more'}</span><b>{person.name}</b><span className="f" />{count}<span className="lb tint" style={{ '--lc': colour } as CSSProperties}>{label}</span></div>);
        if (isOpen) rows.push(<History person={person} phone={phone} viewer={viewer} key={`${person.name}-history`} />);
    }
    return <>
        <div className="p1bar"><button type="button" className="ib gb" aria-label="Refresh"><i className="mi">refresh</i></button><TextHost className="inp2 p1f" icon="search" label="Filter discharges" placeholder={phone ? 'Name, Steam ID or email' : 'Filter by name, Steam ID or email'} value={filter} onChange={setFilter} /><span className="f" /><Pager text="1 - 15 of 212" /></div>
        <div className="pn p1dl">{rows}</div>
    </>;
}
