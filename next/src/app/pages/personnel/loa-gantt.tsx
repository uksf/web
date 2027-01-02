import { BusyButton } from '../../../ui/busy-button';
import { Fragment, type CSSProperties, type ReactNode } from 'react';
import { Expand } from '../../../ui/expand';
import { requested } from './loa-dates';
import { PanControls, usePanSurface, type Pan } from './loa-pan';
import type { Gantt, GanttBar, Loa, OffWindow, Strips, Tag } from './loa-timeline';

export type RowAccess = { canView: (loa: Loa) => boolean; canDelete: (loa: Loa) => boolean; removing: (loa: Loa) => boolean };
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
    return <button type="button" className="qname" aria-expanded={selection.open === loa.id}><b>{loa.name}</b></button>;
}

function Item({ loa, selection, children }: { loa: Loa; selection: Selection; children: (toggle: (() => void) | undefined) => ReactNode }) {
    const open = selection.open === loa.id;
    const viewable = selection.access.canView(loa);
    return <div className={open ? 'row-box loa-item on' : 'row-box loa-item'}>
        {children(viewable ? () => selection.onToggle(loa.id) : undefined)}
        <Expand open={open}><LoaCard loa={loa} selection={selection} /></Expand>
    </div>;
}

function LoaCard({ loa, selection }: { loa: Loa; selection: Selection }) {
    return <div className="loa-detail chart" data-testid="loa-card"><dl><div><dt>Requested</dt><dd>{requested(loa.submitted)}</dd></div><div><dt>Reason</dt><dd>{loa.reason}</dd></div></dl>{selection.access.canDelete(loa) ? <BusyButton busy={selection.access.removing(loa)} type="button" className="gb p4del" onClick={() => selection.onDelete(loa)}><i className="mi" aria-hidden="true">delete_outline</i>Delete</BusyButton> : null}</div>;
}

function Bar({ bar }: { bar: GanttBar }) {
    const style = { left: percent(bar.left), width: percent(bar.width), '--bc': paint(bar.colour) } as CSSProperties;
    return <span className="p4bar" style={style}>{bar.west ? <span className="mi" aria-hidden="true">west</span> : null}{bar.text}{bar.tags ? <Tags tags={bar.tags} /> : null}{bar.east ? <span className="mi" aria-hidden="true">east</span> : null}</span>;
}

function OffDates({ off, name, pan }: { off: OffWindow; name: string; pan: Pan }) {
    return <button type="button" className={`p4off ${off.side}`} style={{ color: paint(off.colour) }} aria-label={`Show the LOA for ${name}, ${off.text}`} onClick={event => { event.stopPropagation(); pan.panTo(off.shift); }}>
        {off.side === 'west' ? <i className="mi" aria-hidden="true">west</i> : null}{off.text}{off.side === 'east' ? <i className="mi" aria-hidden="true">east</i> : null}
    </button>;
}

export function LoaGantt({ gantt, label, selection, pan }: { gantt: Gantt; label: string; selection: Selection; pan: Pan }) {
    const surface = usePanSurface(pan);
    const rows: ReactNode[] = [];
    for (const row of gantt.rows) {
        const open = selection.open === row.loa.id;
        rows.push(<Item loa={row.loa} selection={selection} key={row.loa.id}>{toggle => <div className={['lrow s42 p0 p4gr', open ? 'on' : '', row.dim ? 'qdim' : ''].filter(Boolean).join(' ')} onClick={toggle}><span className="p4gn"><Name loa={row.loa} selection={selection} /></span><span className="p4gt">{row.bar ? <Bar bar={row.bar} /> : null}{row.label ? <span className="p4lab" style={{ left: `calc(${percent(row.label.left)} + 8px)` }}>{row.label.text}<Tags tags={row.label.tags} /></span> : null}{row.off ? <OffDates off={row.off} name={row.loa.name} pan={pan} /> : null}</span></div>}</Item>);
    }
    return <div className="pn p4gantt" data-testid="loa-gantt" {...surface}>
        <div className="p4gr p4ax qax"><span className="p4axl"><span><span className="p4mem">Members · </span>{label}</span><PanControls pan={pan} /></span><span className="p4gt" data-pan-track>{gantt.axis.map(tick => <span className={tick.alternate ? 'alt' : undefined} style={{ left: percent(tick.left) }} key={tick.text}>{tick.text}</span>)}{gantt.selected ? <b className="qselh" style={{ left: percent(gantt.selected.left) }}>{gantt.selected.text}</b> : null}</span></div>
        <div className="p4body"><div className="p4marks">{gantt.marks.map((mark, index) => mark.kind === 'qsel' ? <b className="qsel" style={{ left: percent(mark.left), width: percent(mark.width ?? 0) }} key={index} /> : <i className={mark.kind} style={{ left: percent(mark.left) }} key={index} />)}</div>{rows}</div>
        <div className="p4lg"><span><i className="op" />Saturday op</span><span><i className="tr" />Wednesday training</span><span><i className="nw" />Today</span><span className="f" />{[1, 0, 2].map(state => <Status state={state} key={state} />)}</div>
    </div>;
}

export function LoaStrips({ strips, selection, pan }: { strips: Strips; selection: Selection; pan: Pan }) {
    const surface = usePanSurface(pan);
    const rows: ReactNode[] = [];
    for (const row of strips.rows) {
        const open = selection.open === row.loa.id;
        rows.push(<Item loa={row.loa} selection={selection} key={row.loa.id}>{toggle => <div className={open ? 'qstrip on' : 'qstrip'} style={{ '--sc': paint(row.colour) } as CSSProperties} onClick={toggle}><span className="qnm2"><Name loa={row.loa} selection={selection} />{row.tags.length ? <small>{row.tags.map((tag, index) => <Fragment key={tag.text}>{index ? ' · ' : null}<span style={{ color: paint(tag.colour) }}>{tag.text}</span></Fragment>)}</small> : null}</span><span className="qcells">{row.cells.map((cell, index) => <i className={cell} key={index} />)}{row.off ? <OffDates off={row.off} name={row.loa.name} pan={pan} /> : null}</span></div>}</Item>);
    }
    return <div className="pn qstrips" data-testid="loa-strips" {...surface}><div className="qwk"><PanControls pan={pan} />{strips.weeks.map(week => <span key={week}>{week}</span>)}</div><div className="qstrip qsh"><span /><span className="qcells" data-pan-track>{strips.head.map((day, index) => <i className={day.cls} key={index}>{day.letter}</i>)}</span></div>{rows}</div>;
}
