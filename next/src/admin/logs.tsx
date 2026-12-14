import { type CSSProperties, type ReactNode, useState } from 'react';
import { Select } from '../ui/select';
import { audit, auditTotal, errors, levelColour, logs, logTotal, longDate, shortDate, statusColour, type LogLevel } from './fixture';
import type { Layout } from './frame';

const pageSizes = ['10', '25', '50', '100'] as const;

export function Pager({ range }: { range: string }) {
    const [size, setSize] = useState<typeof pageSizes[number]>('25');
    return <div className="pgr"><Select value={size} options={pageSizes} onChange={setSize} label="Rows per page">{`Rows per page ${size} `}<i className="mi">arrow_drop_down</i></Select><span>{range}</span><button type="button" className="mi" aria-label="Previous page">chevron_left</button><button type="button" className="mi" aria-label="Next page">chevron_right</button></div>;
}

export function FilterField({ initial = '', placeholder = 'Filter' }: { initial?: string; placeholder?: string }) {
    const [value, setValue] = useState(initial);
    return <div className="inp2"><i className="mi">search</i><input className={value ? 'val' : 'ph'} placeholder={placeholder} aria-label={placeholder} value={value} onChange={event => setValue(event.target.value)} />{value ? <><span className="f" /><button type="button" className="mi" aria-label="Clear filter" onClick={() => setValue('')}>close</button></> : null}</div>;
}

export const columns = (template: string) => ({ gridTemplateColumns: template }) as CSSProperties;
export const tone = (colour: string) => ({ '--lc': colour }) as CSSProperties;

export function Header({ template, names, tablet }: { template: string; names: string[]; tablet: boolean }) {
    return <div className={tablet ? 'lr lh t8' : 'lr lh'} style={columns(template)}>{names.map(name => <span key={name}>{name}</span>)}</div>;
}

function Copy({ children }: { children?: ReactNode }) {
    return <div className="lx">{children}<button type="button" className="sb"><i className="mi">content_copy</i>Copy entry</button></div>;
}

const phonePager = { justifyContent: 'space-between', border: 0, padding: 0 } as CSSProperties;

function PhoneAudit({ open }: { open?: number }) {
    return <><FilterField /><div className="pn lt">{audit.slice(0, 12).map(([at, who, message], index) => <div className={index === open ? 'qr op' : 'qr'} key={index}><div className="w"><b>{who}</b><span className="mono">{shortDate(at, false)}</span></div><p>{message}</p></div>)}</div><div className="pgr" style={phonePager}><span>{`1 – 25 of ${auditTotal}`}</span><span><button type="button" className="mi" aria-label="Previous page">chevron_left</button><button type="button" className="mi" aria-label="Next page">chevron_right</button></span></div></>;
}

export function AuditPage({ layout, open }: { layout: Layout; open?: number }) {
    if (layout === 'phone') return <PhoneAudit open={open} />;
    const tablet = layout === 'tablet';
    const template = tablet ? '112px 140px minmax(0,1fr)' : '184px 170px 1fr';
    return <><div className="atb"><FilterField /><span className="f" /><span className="cnt">{`${auditTotal} entries`}</span></div><div className="pn lt"><Header template={template} names={['Time', 'Who', 'Message']} tablet={tablet} />{audit.map(([at, who, message], index) => {
        const isOpen = index === open;
        const row = tablet
            ? <a href="/admin/audit/open" className="lr t8" style={columns(template)} key={index}><span><span className="mono">{shortDate(at)}</span></span><span>{who}</span><span className="t8m">{message}</span></a>
            : <a href={isOpen ? '/admin/audit' : '/admin/audit/open'} className={isOpen ? 'lr op' : 'lr'} style={columns(template)} key={index}><span><span className="mono">{longDate(at)}</span></span><span>{who}</span><span className={isOpen ? 'wr' : undefined}>{message}</span></a>;
        return isOpen ? [row, <Copy key="copy" />] : row;
    })}<Pager range={`1 – 25 of ${auditTotal}`} /></div></>;
}

export function ErrorsPage({ layout, open }: { layout: Layout; open?: number }) {
    const tablet = layout === 'tablet';
    const template = tablet ? '112px 56px 132px minmax(0,1fr)' : '184px 64px 64px 210px 150px 1fr';
    const names = tablet ? ['Time', 'Status', 'User', 'Message'] : ['Time', 'Status', 'Method', 'Endpoint', 'User', 'Message'];
    return <><div className="atb"><FilterField /><span className="f" /><span className="cnt">{`${errors.length} entries`}</span></div><div className="pn lt"><Header template={template} names={names} tablet={tablet} />{errors.map((entry, index) => {
        const isOpen = index === open;
        const status = <span><span className="mlv" style={tone(statusColour(entry.status))}>{entry.status}</span></span>;
        const row = tablet
            ? <a href="/admin/errors/open" className="lr t8" style={columns(template)} key={index}><span><span className="mono">{shortDate(entry.at)}</span></span>{status}<span>{entry.user}</span><span className="t8m">{entry.message}</span></a>
            : <a href={isOpen ? '/admin/errors' : '/admin/errors/open'} className={isOpen ? 'lr op' : 'lr'} style={columns(template)} key={index}><span><span className="mono">{longDate(entry.at)}</span></span>{status}<span><span className="mono">{entry.method}</span></span><span>{entry.endpoint}</span><span>{entry.user}</span><span className={isOpen ? 'wr' : undefined}>{entry.message}</span></a>;
        return isOpen ? [row, <Copy key="copy"><dl className="kv">{entry.detail?.map(([key, value]) => [<dt key={`t${key}`}>{key}</dt>, <dd key={`d${key}`}>{value}</dd>])}</dl></Copy>] : row;
    })}<Pager range={`1 – ${errors.length}`} /></div></>;
}

const levels: LogLevel[] = ['DEBUG', 'INFO', 'WARNING', 'ERROR'];
const levelName = (level: LogLevel) => level[0] + level.slice(1).toLowerCase();

export function Chips({ items, selected = [] }: { items: [label: string, colour: string][]; selected?: string[] }) {
    const [on, setOn] = useState(selected);
    return <>{items.map(([label, colour]) => <button type="button" className={on.includes(label) ? 'chip sel' : 'chip'} style={tone(colour)} aria-pressed={on.includes(label)} key={label} onClick={() => setOn(on.includes(label) ? on.filter(item => item !== label) : [...on, label])}>{label}</button>)}</>;
}

const levelChips = levels.map((level): [string, string] => [levelName(level), levelColour[level]]);

export function LogsPage({ layout, noMatches }: { layout: Layout; noMatches?: boolean }) {
    const tablet = layout === 'tablet';
    const template = tablet ? '112px 64px minmax(0,1fr)' : '184px 90px 1fr';
    return <><div className="atb"><FilterField initial={noMatches ? 'teamspeak reconnect' : ''} /><Chips items={levelChips} selected={noMatches ? ['Error'] : []} /><span className="f" /><span className="cnt">{`${noMatches ? 0 : logTotal} entries`}</span></div><div className="pn lt"><Header template={template} names={['Time', 'Level', 'Message']} tablet={tablet} />{noMatches
        ? <div className="est"><i className="mi">filter_alt_off</i><b>No entries match the filter</b><span>Try another level or search</span><button type="button" className="b2c">Clear filter</button></div>
        : <>{logs.map(([at, level, message], index) => tablet
            ? <div className="lr t8" style={columns(template)} key={index}><span><span className="mono">{shortDate(at)}</span></span><span><span className="mlv" style={tone(levelColour[level])}>{level}</span></span><span className="t8m">{message}</span></div>
            : <div className="lr" style={columns(template)} key={index}><span><span className="mono">{longDate(at)}</span></span><span><span className="mlv" style={tone(levelColour[level])}>{level}</span></span><span>{message}</span></div>)}<Pager range={`1 – 25 of ${logTotal}`} /></>}</div></>;
}
