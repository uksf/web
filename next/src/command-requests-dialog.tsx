import { useState, type CSSProperties, type FormEvent } from 'react';
import { Select } from './ui/command-requests-select';
import { requestKinds, type RequestDialogFixture } from './command-requests-dialog-fixture';

const choices: Record<string, string[]> = {
    'New rank': ['Private', 'Lance Corporal', 'Corporal', 'Sergeant'],
    'New unit': ['Boat Troop', 'Air Troop', 'Reserves'],
    'New role': ['Rifleman', 'Section 2IC', 'Combat Medic'],
    Recipient: ['Pte.Wren.B', 'Pte.Ellingham.O', 'Sgt.Holloway.P', 'Pte.Fenwick.C', 'Pte.Gallagher.S'],
    Unit: ['SFM', 'Pathfinders'],
    Position: ['NCOiC'],
    Troop: ['Air Troop', 'Boat Troop'],
};

export function CommandRequestsDialog({ fixture, onSubmit, memberOrigin = false }: { fixture: RequestDialogFixture; onSubmit: (data: RequestDialogFixture) => void; memberOrigin?: boolean }) {
    const [recipients, setRecipients] = useState(fixture.recipients);
    const [recipient, setRecipient] = useState('');
    const [fields, setFields] = useState(fixture.fields);
    const [reason, setReason] = useState(fixture.reason);
    const [pristine, setPristine] = useState(!memberOrigin && fixture.kind < 6 && fixture.recipients.length < 2);
    function submit(event: FormEvent) {
        event.preventDefault();
        onSubmit({ ...fixture, recipients, fields, reason });
    }
    return <><div className="ovl" /><div className="dlg3" style={memberOrigin ? { width: 860, marginLeft: -388 } : undefined} role="dialog" aria-modal="true" aria-label="New request"><div className="dh"><span className="ttl3">New request</span><span className="f" /><a href={memberOrigin ? '/command/members' : '/command-requests/Cmd-01-Requests'} className="ib" aria-label="Close"><i className="mi">close</i></a></div><div className="dbd"><div className="nr2"><div className="rail">{requestKinds.map(([icon, title, colour], index) => <a href={`/command-requests/Cmd-03-${index + 1}-Request-dialog`} className={fixture.kind === index ? 'on' : ''} style={{ '--tc': colour } as CSSProperties} key={title}><i className="mi">{icon}</i>{title}</a>)}</div><form id="command-requests-form" className="frm" onSubmit={submit} onChange={() => setPristine(false)}>{fixture.kind < 3 && <div className="cf"><label htmlFor="request-recipient">Recipients</label><div className="chips">{recipients.map(name => <button type="button" className="cp2" key={name} aria-label={`Remove ${name}`} onClick={() => setRecipients(current => current.filter(item => item !== name))}>{name}<i className="mi">close</i></button>)}<input id="request-recipient" className="ph" placeholder="Add recipient" value={recipient} onChange={event => setRecipient(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && recipient.trim()) { event.preventDefault(); setRecipients([...recipients, recipient.trim()]); setRecipient(''); } }} /></div></div>}{fields.map(([name, value], index) => <div className="cf" key={name}><label>{`${name}${name === 'Troop' ? ' ' : ''}`}{name === 'Troop' && <span className="nt2">optional</span>}</label><Select label={name} className={`dsel${value ? '' : ' ph'}`} value={value} options={choices[name]} onChange={next => { setPristine(false); setFields(current => current.map((field, i) => i === index ? [name, next] : field)); }} /></div>)}{fixture.kind === 6 && <div className="hint2 warn"><i className="mi">warning</i><span>When it is approved, they are discharged and removed from every unit</span></div>}<div className="cf"><label htmlFor="request-reason">Reason</label><textarea id="request-reason" className="rsx" style={reason ? undefined : { color: 'var(--quiet)' }} placeholder="Why is this needed?" value={reason} onChange={event => setReason(event.target.value)} /></div></form></div></div><div className="dft2"><a href={memberOrigin ? '/command/members' : '/command-requests/Cmd-01-Requests'} className="gb">Cancel</a><span className="f" /><button type="submit" form="command-requests-form" className={fixture.kind === 6 ? 'gred' : `gd${reason && !pristine ? '' : ' off2'}`} disabled={!reason || pristine}>{fixture.kind === 6 ? 'Submit discharge request' : recipients.length > 1 ? `Submit ${recipients.length} requests` : 'Submit request'}</button></div></div></>;
}
