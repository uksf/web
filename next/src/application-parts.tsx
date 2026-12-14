import { type FormEvent, type ReactNode, useState } from 'react';
import type { Application } from './rec-applications';
import { recruiters } from './rec-fixture';
import { ProcessingChip } from './rec-parts';
import { UkFlag } from './ui/flag';
import { Select } from './ui/select';

export const stateChip: Record<Application['state'], [string, string]> = { WAITING: ['rvs', 'Waiting'], ACCEPTED: ['rvs ok', 'Accepted'], REJECTED: ['rvs no', 'Rejected'] };

export type ApplicationActions = { onApprove?: () => void; onReject?: () => void; onReset?: () => void; onReactivate?: () => void; onSend?: (text: string) => void; onAssign?: (recruiter: string) => void };

const recruiterOptions = recruiters.map(item => ({ value: item.name, label: item.name }));

export function RecruiterSelect({ application, actions, phone }: { application: Application; actions: ApplicationActions; phone?: boolean }) {
    const [value, setValue] = useState(application.recruiter);
    const change = (next: string) => { setValue(next); actions.onAssign?.(next); };
    return <Select className="rvd" label="SR1" value={value} options={recruiterOptions} onChange={change}>{option => phone ? <><span><small>SR1</small>{` ${option.label}`}</span><i className="mi">arrow_drop_down</i></> : <><small>SR1</small>{option.label}<i className="mi">arrow_drop_down</i></>}</Select>;
}

export function DecisionButtons({ application, actions }: { application: Application; actions: ApplicationActions }) {
    if (application.state === 'ACCEPTED') return <button type="button" className="gb rvred" onClick={actions.onReset}>Reset to candidate</button>;
    if (application.state === 'REJECTED') return <button type="button" className="gb" onClick={actions.onReactivate}>Reactivate</button>;
    return <><button type="button" className="gb" onClick={actions.onReject}>Reject</button><button type="button" className="gd" onClick={actions.onApprove}>Approve</button></>;
}

const field = (label: string, value: ReactNode) => <div key={label}><small>{label}</small><span>{value}</span></div>;

export function ApplicationPanel({ application, columns }: { application: Application; columns: number }) {
    const fields = application.state === 'WAITING'
        ? [field('Applied', application.applied), field('Processing', <ProcessingChip text={application.processing ?? ''} difference={application.processingDifference ?? 0} />), field('Average', application.average), field('Next candidate op', application.nextOp)]
        : [field('Applied', application.applied), field(application.state === 'ACCEPTED' ? 'Accepted' : 'Rejected', application.decided), field('Took', application.took), field('Average', application.average)];
    return <div className="pn rvp"><h3>Application</h3><div className="rvfa" style={{ gridTemplateColumns: `repeat(${columns},1fr)` }}>{fields}</div></div>;
}

export function CandidatePanel({ application, columns }: { application: Application; columns: number }) {
    return <div className="pn rvp"><h3>Candidate</h3>
        <div className="rvf" style={{ gridTemplateColumns: `repeat(${columns},1fr)` }}>
            {field('Nationality', <><UkFlag />United Kingdom</>)}
            {field('Date of birth', application.born)}
            {field('Age', <span className="gn">{application.age}</span>)}
            {field('Found us through', application.source)}
            {field('Military experience', application.military)}
        </div>
        <div className="rvt"><small>Background</small><p>{application.background}</p></div>
    </div>;
}

export function ExperiencePanel({ application }: { application: Application }) {
    return <div className="pn rvp"><h3>Experience</h3>
        <div className="rvt"><small>Arma experience</small><p>{application.arma}</p></div>
        <div className="rvt"><small>Previous units</small><p>{application.previousUnits}</p></div>
        <div className="rvt"><small>Role preferences</small><div className="rvch">{application.roles.map(role => <span key={role}>{role}</span>)}</div></div>
    </div>;
}

export function ChatPanel({ application, actions }: { application: Application; actions: ApplicationActions }) {
    const [tab, setTab] = useState('application');
    const [text, setText] = useState('');
    const send = (event: FormEvent) => { event.preventDefault(); if (text.trim()) { actions.onSend?.(text); setText(''); } };
    const tabLink = (id: string, label: string, count: number) => <a role="tab" tabIndex={0} aria-selected={tab === id} className={tab === id ? 'on' : undefined} onClick={() => setTab(id)}>{label}<small>{count}</small></a>;
    return <div className="pn rvp">
        <nav className="rvx" role="tablist">{tabLink('application', 'Application chat', application.messages.length)}{tabLink('recruiter', 'Recruiter chat', application.recruiterChat)}</nav>
        <span className="rvn"><i className="mi">visibility</i>The candidate can see this</span>
        <div className="rvm">{application.messages.map(message => <div className="m" key={message.text}><b>{message.from}</b><em>{message.when}</em><p>{message.text}</p></div>)}</div>
        <form className="rvi" onSubmit={send}><textarea className="ta" aria-label="Message" placeholder={`Write to ${application.first}`} value={text} onChange={event => setText(event.target.value)} /><button type="submit" className="gb">Send</button></form>
    </div>;
}
