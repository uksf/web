import { type CSSProperties, useState } from 'react';
import { type Applicant, type Recruiter, funnel, history, historyTotal, infoTimes, outcome, processingColour, recruiters, statistics } from './rec-fixture';
import { UkFlag } from './ui/flag';
import { Select } from './ui/select';
import { Toggle } from './ui/toggle';

export const applicationHref = (id: string) => `/recruitment/${id}`;

export function ProcessingChip({ text, difference }: { text: string; difference: number }) {
    return <span className="rcp" style={{ '--pc': processingColour(difference) } as CSSProperties}><i className="mi">schedule</i>{text}</span>;
}

export function ApplicantCard({ applicant }: { applicant: Applicant }) {
    return <a href={applicationHref(applicant.id)} className="pn rcc">
        <div className="t"><UkFlag /><b>{applicant.name}</b><span className="f" /><ProcessingChip text={applicant.processing} difference={applicant.processingDifference} /></div>
        <div className="l"><span><i className="mi">person</i>SR1 <b>{applicant.recruiter}</b></span><span><i className="mi">event</i>{`Applied ${applicant.applied}`}</span></div>
        <div className="l"><span className="tsx"><i className={applicant.teamspeak ? 'dt on' : 'dt'} />{applicant.teamspeak ? `Online as ${applicant.teamspeak}` : 'Offline'}</span><span className="lk">{applicant.email}</span><span className="lk">Steam profile</span></div>
    </a>;
}

export function PhoneCard({ applicant }: { applicant: Applicant }) {
    return <a href={applicationHref(applicant.id)} className="pn pcd">
        <div className="t"><UkFlag /><b>{applicant.name}</b><span className="f" /><ProcessingChip text={applicant.processing} difference={applicant.processingDifference} /></div>
        <small>SR1 <b>{applicant.recruiter}</b>{` · Applied ${applicant.applied}`}</small>
    </a>;
}

const filters = [{ value: 'all', label: 'All SR1' }, ...recruiters.map(item => ({ value: item.name, label: item.name }))];
const sorts = [{ value: 'newest', label: 'Newest first' }, { value: 'oldest', label: 'Oldest first' }];

export function History() {
    const [filter, setFilter] = useState('all');
    const [sort, setSort] = useState('newest');
    const [query, setQuery] = useState('');
    return <>
        <div className="rcbar">
            <div className="inp2"><i className="mi">search</i><input className="ph" aria-label="Search history" placeholder="Name, rank, role or unit" value={query} onChange={event => setQuery(event.target.value)} /></div>
            <Select className="gb" label="SR1" value={filter} options={filters} onChange={setFilter}>{option => <><i className="mi">filter_list</i>{option.label}<i className="mi">arrow_drop_down</i></>}</Select>
            <Select className="gb" label="Sort" value={sort} options={sorts} onChange={setSort}>{option => <><i className="mi">sort</i>{option.label}<i className="mi">arrow_drop_down</i></>}</Select>
            <span className="f" />
            <span className="pgn">{historyTotal}<button type="button" className="mi" aria-label="Previous page">chevron_left</button><button type="button" className="mi" aria-label="Next page">chevron_right</button></span>
        </div>
        <div className="pn rct">
            <div className="rcr h"><span>Name</span><span>SR1</span><span>Applied</span><span>Outcome</span><span>Took</span></div>
            {history.map(row => {
                const result = outcome(row);
                return <a key={row.name} href={applicationHref(row.id)} className="rcr"><b>{row.name}</b><span className="s">{row.recruiter}</span><span className="s">{row.applied}</span><span className="o" style={{ '--oc': result.colour } as CSSProperties}><i className="mi">{result.icon}</i>{result.label}</span><span className="s">{row.took}</span></a>;
            })}
        </div>
    </>;
}

export function TakingPanel() {
    const [taking, setTaking] = useState(false);
    return <div className="pn rcq"><div className="rctk"><div><b>{taking ? 'You are taking applications' : 'You are not taking applications'}</b><small>{taking ? 'New applicants can be given to you' : 'New applicants are not given to you'}</small></div><Toggle className="sw" label="Take applications" checked={taking} onChange={setTaking} /></div></div>;
}

export function Marker({ recruiter, lead }: { recruiter: Recruiter; lead: boolean }) {
    if (lead) return <Toggle className="sw" label={`${recruiter.name} takes applications`} checked={recruiter.taking} />;
    return <span className={recruiter.taking ? 'rcon on' : 'sw'} />;
}

export const activeRecruiters = (empty: boolean) => recruiters.map(item => empty ? { ...item, active: 0 } : item);
export const total = (item: Recruiter) => item.active + item.accepted + item.rejected;

export function ActivityPanel({ lead, empty }: { lead: boolean; empty: boolean }) {
    return <div className="pn rcq"><h3>SR1 activity</h3><div>
        <div className="rca h"><span /><span>SR1</span><span>Active</span><span>Accepted</span><span>Rejected</span><span>Total</span></div>
        {activeRecruiters(empty).map(item => <div className="rca" key={item.name}><Marker recruiter={item} lead={lead} /><span>{item.name}</span><span>{item.active}</span><span>{item.accepted}</span><span>{item.rejected}</span><span>{total(item)}</span></div>)}
    </div></div>;
}

export function StatisticsPanel() {
    const [period, setPeriod] = useState('month');
    const option = (value: string, label: string) => <span role="radio" aria-checked={period === value} tabIndex={0} className={period === value ? 'on' : undefined} onClick={() => setPeriod(value)} onKeyDown={event => { if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); setPeriod(value); } }}>{label}</span>;
    return <div className="pn rcq"><h3>Statistics</h3>
        <div className="rcsg" role="radiogroup" aria-label="Period">{option('month', 'Last month')}{option('total', 'Total')}</div>
        <div><div className="rcy h"><span /><span>You</span><span>All SR1</span></div>{statistics.map(([label, you, all]) => <div className="rcy" key={label}><span>{label}</span><b>{you}</b><b>{all}</b></div>)}</div>
        <div className="rck">Funnel</div>
        <div>{funnel.map(([label, count, share, width]) => <div className="rcf" key={label}><div className="lb">{label}<span><b>{count}</b>{share ? <small>{share}</small> : null}</span></div><div className="br"><i style={{ width }} /></div></div>)}</div>
        <div className="rck">Time on the info page</div>
        <div>{infoTimes.map(([label, value]) => <div className="rcl" key={label}>{label}<b>{value}</b></div>)}</div>
    </div>;
}
