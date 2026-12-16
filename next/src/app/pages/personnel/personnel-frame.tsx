import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuthState } from '../../../core/auth-context';
import { PageHeader } from '../../../ui/page-header';
import { usePhone } from '../../shell/use-phone';
import './personnel.css';
import './personnel-dialog.css';

export type PersonnelTab = 'roster' | 'loas' | 'discharges';

const allTabs: [PersonnelTab, string][] = [['roster', 'Roster'], ['loas', 'LOAs'], ['discharges', 'Discharges']];

export function PersonnelFrame({ tab, children }: { tab: PersonnelTab; children: ReactNode }) {
    const phone = usePhone();
    const { permissions } = useAuthState();
    const tabs = permissions.includes('DISCHARGES') ? allTabs : allTabs.filter(([id]) => id === 'loas');
    const nav = <nav className="p1tabs" aria-label="Personnel">{tabs.map(([id, name]) => <NavLink to={`/personnel/${id}`} className={id === tab ? 'on' : ''} aria-current={id === tab ? 'page' : undefined} key={id}>{name}</NavLink>)}</nav>;
    return <div className={`pers ${tab}`} data-testid="personnel">
        {phone ? <><div className="p1head"><h1>Personnel</h1></div>{nav}</> : <PageHeader title="Personnel" tabs={nav} />}
        <div className="p1body">{children}</div>
    </div>;
}

export function Pager({ start, end, total, onPrevious, onNext }: { start: number; end: number; total: number; onPrevious: () => void; onNext: () => void }) {
    if (!total) return null;
    return <span className="p1pg"><span className="k2">{`${start} - ${end} of ${total}`}</span><button type="button" className="ib gb" aria-label="Previous page" disabled={start <= 1} onClick={onPrevious}><i className="mi">chevron_left</i></button><button type="button" className="ib gb" aria-label="Next page" disabled={end >= total} onClick={onNext}><i className="mi">chevron_right</i></button></span>;
}

export function SearchField({ label, placeholder, value, onChange }: { label: string; placeholder: string; value: string; onChange: (value: string) => void }) {
    return <label className="inp2 p1f"><i className="mi" aria-hidden="true">search</i><input type="search" aria-label={label} placeholder={placeholder} value={value} onChange={event => onChange(event.target.value)} /></label>;
}
