import { BusyButton } from '../../../ui/busy-button';
import type { CSSProperties } from 'react';
import { Chevron } from '../../../ui/expand';
import { Link } from 'react-router-dom';

export type Discharge = { id: string; timestamp: string; rank: string; unit: string; role: string; dischargedBy: string; reason: string };
export type DischargeCollection = { id: string; accountId: string; name: string; reinstated: boolean; requestExists: boolean; discharges: Discharge[] };
export type RowActions = { personnel: boolean; pending: boolean; onReinstate: () => void; onRequest: () => void };

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
const dateFormat = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: '2-digit', year: '2-digit' });
const shortDate = (value: string) => dateFormat.format(new Date(value));

export function dischargeState(person: DischargeCollection, phone: boolean): [string, string] {
    const count = person.discharges.length;
    if (person.requestExists) return [phone ? 'Request sent' : 'Reinstate request created', 'var(--late)'];
    if (person.reinstated) return [phone ? 'Reinstated' : `Has been reinstated ${count === 1 ? 'once' : 'twice'} (Current Member)`, 'var(--reinstated)'];
    const rejoins = Math.max(0, 3 - count);
    if (!rejoins) return ['Cannot rejoin', 'var(--rejected)'];
    return [phone ? `${plural(rejoins, 'rejoin')} left` : `Can rejoin ${plural(rejoins, 'more time')}`, rejoins === 1 ? 'var(--late)' : 'var(--approved)'];
}

function Actions({ person, actions }: { person: DischargeCollection; actions: RowActions }) {
    const direct = actions.personnel && person.discharges.length < 3;
    const request = !person.requestExists && (!actions.personnel || person.discharges.length >= 3);
    const disabled = person.reinstated || actions.pending;
    return <div className="p1act">
        <Link to={`/profile/${person.accountId}`} className="gd">View profile</Link><span className="f" />
        {direct ? <BusyButton type="button" className="gd" busy={actions.pending} disabled={disabled || person.requestExists} title={`Reinstate ${person.name} as a member`} onClick={actions.onReinstate}>Reinstate</BusyButton> : null}
        {request ? <button type="button" className="gd" disabled={disabled} title={`Request ${person.name} to be reinstated as a member`} onClick={actions.onRequest}>Request reinstate</button> : null}
    </div>;
}

export function DischargeHistory({ person, phone, actions }: { person: DischargeCollection; phone: boolean; actions: RowActions }) {
    const rows = person.discharges;
    if (phone) return <div className="p1dx">{rows.map(row => <div className="p1hc" key={row.id}><span className="k2">{shortDate(row.timestamp)}</span><b>{`${row.rank}, ${row.unit}`}</b><span>{row.role}</span><span className="p1s">{`Requested by ${row.dischargedBy}`}</span><p>{row.reason}</p></div>)}<Actions person={person} actions={actions} /></div>;
    return <div className="p1dx"><div className="p1hr p1hh"><span>Date</span><span>Rank</span><span>Unit</span><span>Role</span><span>Discharge requester</span><span>Reason</span></div>{rows.map(row => <div className="p1hr" key={row.id}><span className="k2">{shortDate(row.timestamp)}</span><span>{row.rank}</span><span>{row.unit}</span><span>{row.role}</span><span>{row.dischargedBy}</span><span className="p1why">{row.reason}</span></div>)}<Actions person={person} actions={actions} /></div>;
}

export function DischargeRow({ person, open, phone, onToggle }: { person: DischargeCollection; open: boolean; phone: boolean; onToggle: () => void }) {
    const [label, colour] = dischargeState(person, phone);
    const count = !phone && open ? <span className="k2">{plural(person.discharges.length, 'discharge')}</span> : null;
    return <button type="button" className={open ? 'lrow s42 nest p1dr on' : 'lrow s42 nest p1dr'} aria-expanded={open} onClick={onToggle}><Chevron open={open} /><b>{person.name}</b><span className="f" />{count}<span className="lb tint" style={{ '--lc': colour } as CSSProperties}>{label}</span></button>;
}
