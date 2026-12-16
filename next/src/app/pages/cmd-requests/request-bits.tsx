import type { CSSProperties } from 'react';
import { NavLink } from 'react-router-dom';
import { PageHeader } from '../../../ui/page-header';
import '../../../ui/phone-tabs.css';
import { change, historyResult, reviewState, typeStyle, type CommandRequest, type HistoryItem } from './requests-data';

const tabs = ['Requests', 'Members', 'Units', 'Ranks', 'Roles', 'Training'];

export function CommandHeader() {
    return <PageHeader title="Command" tabs={<nav className="p1tabs ptabs" aria-label="Command sections"><span className="tfd l" aria-hidden="true"><i className="mi">chevron_left</i></span>{tabs.map(name => <NavLink key={name} to={`/command/${name.toLowerCase()}`} className={({ isActive }) => isActive ? 'on' : ''}>{name}</NavLink>)}<span className="tfd" aria-hidden="true"><i className="mi">chevron_right</i></span></nav>} />;

}

export function TypeTag({ colorKey, displayType }: { colorKey: string; displayType: string }) {
    const style = typeStyle(colorKey, displayType);
    return <span className="tt" style={{ '--tc': style.colour } as CSSProperties}><i className="mi" aria-hidden="true">{style.icon}</i>{style.label}</span>;
}

export function Change({ request }: { request: CommandRequest }) {
    const [from, to] = change(request);
    return <div className="chg">{from}<i className="mi" aria-label="to">arrow_forward</i><b>{to}</b></div>;
}

export function ResultIcon({ item, accountId }: { item: HistoryItem; accountId: string }) {
    const result = historyResult(item, accountId);
    return <i className="mi res-i" style={{ color: result.colour }} aria-label={result.word}>{result.icon}</i>;
}

const approvedVerbs: Record<string, string> = { promotion: 'promoted to', demotion: 'demoted to', transfer: 'moved to', 'aux-transfer': 'moved to', 'sec-transfer': 'moved to', role: 'is now', cocp: 'is now', 'medic-attachment': 'attached to', loa: 'away' };

export function Sentence({ item }: { item: HistoryItem }) {
    const [from, to] = change(item.data);
    const key = item.colorKey;
    if (item.state === null) return <div className="tx"><b>{item.data.displayRecipient}</b>{` ${typeStyle(key, item.displayType).label.toLowerCase()}, state unknown`}</div>;
    const approved = item.state === reviewState.approved;
    const [verb, value] = approved
        ? key === 'loa' ? ['away', from] : approvedVerbs[key] ? [approvedVerbs[key], to] : key === 'unit-removal' ? ['removed from', from] : key === 'discharge' ? ['discharged', ''] : [item.data.type.toLowerCase(), to]
        : key.includes('transfer') ? ['stays in', from] : ['promotion', 'demotion', 'role', 'cocp'].includes(key) ? ['keeps', from] : [`${typeStyle(key, item.displayType).label.toLowerCase()} not approved`, ''];
    return <div className="tx"><b>{item.data.displayRecipient}</b>{` ${verb} `}{value ? <b>{value}</b> : null}</div>;
}
