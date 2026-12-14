import { useState, type FormEvent } from 'react';
import { Select } from './ui/command-requests-select';

export type MobileRequestFixture = { title: string; recipients: string[]; fields: [string, string, string[]][]; reason: string; warning?: boolean };

export const mobileRankFixture: MobileRequestFixture = {
    title: 'Promote or demote',
    recipients: ['Pte.Ellingham.O', 'Pte.Dunmore.W'],
    fields: [['New rank', 'Lance Corporal', ['Private', 'Lance Corporal', 'Corporal', 'Sergeant']]],
    reason: 'Both lead fireteams well on main ops',
};

export const mobileTransferFixture: MobileRequestFixture = {
    title: 'Transfer',
    recipients: ['Pte.Wren.B'],
    fields: [['New unit', 'Boat Troop', ['Boat Troop', 'Air Troop', 'Reserves']]],
    reason: 'Back from long-term LOA',
};

export const mobileRoleFixture: MobileRequestFixture = {
    title: 'Assign role',
    recipients: ['Pte.Ellingham.O'],
    fields: [['New role', 'Section 2IC', ['Rifleman', 'Section 2IC', 'Combat Medic']]],
    reason: 'Goes with the promotion',
};

export const mobilePositionFixture: MobileRequestFixture = {
    title: 'Chain of command position',
    recipients: [],
    fields: [['Recipient', 'Sgt.Holloway.P', ['Sgt.Holloway.P', 'Pte.Ellingham.O']], ['Unit', 'SFM', ['SFM', 'Pathfinders']], ['Position', 'NCOiC', ['NCOiC']]],
    reason: 'Has run SFM since the last NCOiC left',
};

export const mobileRemovalFixture: MobileRequestFixture = {
    title: 'Unit removal',
    recipients: [],
    fields: [['Recipient', 'Pte.Fenwick.C', ['Pte.Fenwick.C', 'Sgt.Holloway.P']], ['Unit', 'Pathfinders', ['Pathfinders', 'SFM']]],
    reason: 'Has not attended Pathfinders training since August',
};

export const mobileMedicFixture: MobileRequestFixture = {
    title: 'Medic attachment',
    recipients: [],
    fields: [['Recipient', 'Sgt.Holloway.P', ['Sgt.Holloway.P', 'Pte.Ellingham.O']], ['Troop', 'Air Troop', ['Air Troop', 'Boat Troop']]],
    reason: 'Air Troop has no medic on main ops',
};

export const mobileDischargeFixture: MobileRequestFixture = {
    title: 'Discharge',
    recipients: [],
    fields: [['Recipient', 'Pte.Gallagher.S', ['Pte.Gallagher.S', 'Pte.Ellingham.O']]],
    reason: 'Inactive for 8 weeks with no LOA',
    warning: true,
};

export function CommandRequestsMobileForm({ fixture, onSubmit }: { fixture: MobileRequestFixture; onSubmit: (data: MobileRequestFixture) => void }) {
    const [recipients, setRecipients] = useState(fixture.recipients);
    const [recipient, setRecipient] = useState('');
    const [fields, setFields] = useState(fixture.fields);
    const [reason, setReason] = useState(fixture.reason);
    function submit(event: FormEvent) {
        event.preventDefault();
        onSubmit({ ...fixture, recipients, fields, reason });
    }
    return <div className="nlx fs"><div className="fsh"><a href="/command-requests/Mobile-40-Phone-New-request" className="ib" aria-label="Back"><i className="mi">arrow_back</i></a><span className="ttl3" style={{ fontSize: 18 }}>{fixture.title}</span></div><div className="dbd"><form id="command-requests-mobile-form" className="fsx" onSubmit={submit}>{fixture.recipients.length > 0 && <div className="cf"><label htmlFor="mobile-recipient">Recipients</label><div className="chips">{recipients.map(name => <button type="button" className="cp2" key={name} aria-label={`Remove ${name}`} onClick={() => setRecipients(current => current.filter(item => item !== name))}>{name}<i className="mi">close</i></button>)}<input id="mobile-recipient" className="ph" placeholder="Add recipient" value={recipient} onChange={event => setRecipient(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && recipient.trim()) { event.preventDefault(); setRecipients([...recipients, recipient.trim()]); setRecipient(''); } }} /></div></div>}{fields.map(([name, value, options], index) => <div className="cf" key={name}><label>{`${name}${name === 'Troop' ? ' ' : ''}`}{name === 'Troop' && <span className="nt2">optional</span>}</label><Select label={name} className="dsel" value={value} options={options} onChange={next => setFields(current => current.map((field, i) => i === index ? [name, next, options] : field))} /></div>)}{fixture.warning && <div className="hint2 warn"><i className="mi">warning</i><span>When it is approved, they are discharged and removed from every unit</span></div>}<div className="cf"><label htmlFor="mobile-reason">Reason</label><textarea id="mobile-reason" className="rsx" value={reason} onChange={event => setReason(event.target.value)} /></div></form></div><span className="f" /><button type="submit" form="command-requests-mobile-form" className={`${fixture.warning ? 'gred' : 'gd'} wide`}>{fixture.warning ? 'Submit discharge request' : recipients.length > 1 ? `Submit ${recipients.length} requests` : 'Submit request'}</button></div>;
}
