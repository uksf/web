import { Fragment, type CSSProperties, type ReactNode } from 'react';
import { requested } from './loa-dates';
import type { Gantt, GanttBar, Loa, Strips, Tag } from './loa-timeline';

export type RowAccess = { canView: (loa: Loa) => boolean; canDelete: (loa: Loa) => boolean };
type Selection = { open: string | null; onToggle: (id: string) => void; onDelete: (loa: Loa) => void; access: RowAccess };

const percent = (value: number) => `${value.toFixed(3)}%`;
const paint = (colour: string) => `var(--${colour})`;
const statuses: [string, string, string][] = [['late', 'schedule', 'Pending'], ['approved', 'check_circle_outline', 'Approved'], ['rejected', 'remove_circle_outline', 'Rejected']];

export function Status({ state }: { state: number }) {
    const [colour, icon, name] = statuses[state] ?? statuses[0];
    return <span className="p4st" style={{ color: paint(colour) }}><i className="mi" aria-hidden="true">{icon}</i>{name}</span>;
}

function Tags({ tags }: { tags: Tag[] }) {
    return <>{tags.map(tag => <em style={{ color: paint(tag.colour) }} key={tag.text}>{` · ${tag.text}`}</em>)}</>;
}

function Name({ loa, selection }: { loa: Loa; selection: Selection }) {
    if (!selection.access.canView(loa)) return <b>{loa.name}</b>;
    return <button type="button" className="qname" aria-expanded={selection.open === loa.id} onClick={() => selection.onToggle(loa.id)}><b>{loa.name}</b></button>;
}

export function LoaCard({ loa, deletable, onDelete }: { loa: Loa; deletable: boolean; onDelete?: () => void }) {
    return <span className="qcard"><div className="qcd"><div><span className="k2">Requested</span><span>{requested(loa.submitted)}</span></div><div className="p4why"><span className="k2">Reason</span><span>{loa.reason}</span></div>{deletable && onDelete ? <button type="button" className="gb p4del" onClick={onDelete}><i className="mi" aria-hidden="true">delete_outline</i>Delete</button> : null}</div></span>;
}

function Bar({ bar }: { bar: GanttBar }) {
    const style = { left: percent(bar.left), width: percent(bar.width), '--bc': paint(bar.colour) } as CSSProperties;
    return <span className="p4bar" style={style}>{bar.west ? <span className="mi" aria-hidden="true">west</span> : null}{bar.text}{bar.tags ? <Tags tags={bar.tags} /> : null}{bar.east ? <span className="mi" aria-hidden="true">east</span> : null}</span>;
}

export function LoaGantt({ gantt, label, selection }: { gantt: Gantt; label: string; selection: Selection }) {
    const rows: ReactNode[] = [];
    for (const row of gantt.rows) {
        const open = selection.open === row.loa.id;
        rows.push(<div className={['lrow s42 p0 p4gr', open ? 'on' : '', row.dim ? 'qdim' : ''].filter(Boolean).join(' ')} key={row.loa.id}><span className="p4gn"><Name loa={row.loa} selection={selection} /></span><span className="p4gt">{row.bar ? <Bar bar={row.bar} /> : null}{row.label ? <span className="p4lab" style={{ left: `calc(${percent(row.label.left)} + 8px)` }}>{row.label.text}<Tags tags={row.label.tags} /></span> : null}</span></div>);
        if (open) rows.push(<div className="p4gr qund" key={`${row.loa.id}-detail`}><span /><span className="p4gt"><LoaCard loa={row.loa} deletable={selection.access.canDelete(row.loa)} onDelete={() => selection.onDelete(row.loa)} /></span></div>);
    }
    return <div className="pn p4gantt" data-testid="loa-gantt">
        <div className="p4gr p4ax qax"><span>{label}</span><span className="p4gt">{gantt.axis.map(tick => <span style={{ left: percent(tick.left) }} key={tick.text}>{tick.text}</span>)}{gantt.selected ? <b className="qselh" style={{ left: percent(gantt.selected.left) }}>{gantt.selected.text}</b> : null}</span></div>
        <div className="p4body"><div className="p4marks">{gantt.marks.map((mark, index) => mark.kind === 'qsel' ? <b className="qsel" style={{ left: percent(mark.left), width: percent(mark.width ?? 0) }} key={index} /> : <i className={mark.kind} style={{ left: percent(mark.left) }} key={index} />)}</div>{rows}</div>
        <div className="p4lg"><span><i className="op" />Saturday op</span><span><i className="tr" />Wednesday training</span><span><i className="nw" />Today</span><span className="f" />{[1, 0, 2].map(state => <Status state={state} key={state} />)}</div>
    </div>;
}

export function LoaStrips({ strips, selection }: { strips: Strips; selection: Selection }) {
    const rows: ReactNode[] = [];
    for (const row of strips.rows) {
        const open = selection.open === row.loa.id;
        rows.push(<div className={open ? 'qstrip on' : 'qstrip'} style={{ '--sc': paint(row.colour) } as CSSProperties} key={row.loa.id}><span className="qnm2"><Name loa={row.loa} selection={selection} />{row.tags.length ? <small>{row.tags.map((tag, index) => <Fragment key={tag.text}>{index ? ' · ' : null}<span style={{ color: paint(tag.colour) }}>{tag.text}</span></Fragment>)}</small> : null}</span><span className="qcells">{row.cells.map((cell, index) => <i className={cell} key={index} />)}</span></div>);
        if (open) rows.push(<div className="qstrip qund2" key={`${row.loa.id}-detail`}><LoaCard loa={row.loa} deletable={selection.access.canDelete(row.loa)} onDelete={() => selection.onDelete(row.loa)} /></div>);
    }
    return <div className="pn qstrips" data-testid="loa-strips"><div className="qwk">{strips.weeks.map(week => <span key={week}>{week}</span>)}</div><div className="qstrip qsh"><span /><span className="qcells">{strips.head.map((day, index) => <i className={day.cls} key={index}>{day.letter}</i>)}</span></div>{rows}</div>;
}
