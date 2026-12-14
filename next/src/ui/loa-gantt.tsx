import { Fragment, type CSSProperties, type ReactNode } from 'react';

export type Tag = { text: string; colour: string };
export type LoaDetail = { requested: string; reason: string };
export type GanttBar = { left: number; width: number; colour: string; west?: boolean; east?: boolean; text?: string; tags?: Tag[] };
export type GanttRow = { name: string; link: boolean; open?: boolean; dim?: boolean; bar?: GanttBar; label?: { left: number; text: string; tags: Tag[] }; detail?: LoaDetail };
export type Gantt = { axis: { left: number; text: string }[]; selected: { left: number; text: string } | null; marks: { kind: string; left: number; width?: number }[]; rows: GanttRow[] };
export type StripRow = { name: string; link: boolean; open?: boolean; colour: string; cells: string[]; tags?: Tag[]; detail?: LoaDetail };
export type Strips = { weeks: string[]; head: { letter: string; cls: string }[]; rows: StripRow[] };
export type Viewer = { seesReasons: boolean };

const percent = (value: number) => `${value.toFixed(3)}%`;
const paint = (colour: string) => `var(--${colour})`;
const statuses: [string, string, string][] = [['approved', 'check_circle_outline', 'Approved'], ['late', 'schedule', 'Pending'], ['rejected', 'remove_circle_outline', 'Rejected']];

export function Status({ status }: { status: string }) {
    const [colour, icon, name] = statuses.find(item => item[2] === status)!;
    return <span className="p4st" style={{ color: paint(colour) }}><i className="mi">{icon}</i>{name}</span>;
}

function Tags({ tags }: { tags?: Tag[] }) {
    return <>{tags?.map(tag => <em style={{ color: paint(tag.colour) }} key={tag.text}>{tag.text}</em>)}</>;
}

function Name({ row, href }: { row: { name: string; link: boolean }; href: string }) {
    return row.link ? <a className="qlink" href={href}><b>{row.name}</b></a> : <b>{row.name}</b>;
}

export function LoaCard({ detail, viewer, onDelete }: { detail: LoaDetail; viewer: Viewer; onDelete: () => void }) {
    return <span className="qcard"><div className="qcd"><div><span className="k2">Requested</span><span>{detail.requested}</span></div>{viewer.seesReasons ? <div className="p4why"><span className="k2">Reason</span><span>{detail.reason}</span></div> : null}<button type="button" className="gb p4del" onClick={onDelete}><i className="mi">delete_outline</i>Delete</button></div></span>;
}

function Bar({ bar }: { bar: GanttBar }) {
    const style = { left: percent(bar.left), width: percent(bar.width), '--bc': paint(bar.colour) } as CSSProperties;
    return <span className="p4bar" style={style}>{bar.west ? <span className="mi">west</span> : null}{bar.text}<Tags tags={bar.tags} />{bar.east ? <span className="mi">east</span> : null}</span>;
}

export function LoaGantt({ gantt, viewer, base, onDelete }: { gantt: Gantt; viewer: Viewer; base: string; onDelete: () => void }) {
    const rows: ReactNode[] = [];
    for (const row of gantt.rows) {
        rows.push(<div className={['p4gr', row.open ? 'on' : '', row.dim ? 'qdim' : ''].filter(Boolean).join(' ')} key={rows.length}><span className="p4gn"><Name row={row} href={row.open ? base : `${base}/whitlock`} /></span><span className="p4gt">{row.bar ? <Bar bar={row.bar} /> : null}{row.label ? <span className="p4lab" style={{ left: `calc(${percent(row.label.left)} + 8px)` }}>{row.label.text}<Tags tags={row.label.tags} /></span> : null}</span></div>);
        if (row.open && row.detail) rows.push(<div className="p4gr qund" key={rows.length}><span /><span className="p4gt"><LoaCard detail={row.detail} viewer={viewer} onDelete={onDelete} /></span></div>);
    }
    return <div className="pn p4gantt">
        <div className="p4gr p4ax qax"><span /><span className="p4gt">{gantt.axis.map(tick => <span style={{ left: percent(tick.left) }} key={tick.text}>{tick.text}</span>)}{gantt.selected ? <b className="qselh" style={{ left: percent(gantt.selected.left) }}>{gantt.selected.text}</b> : null}</span></div>
        <div className="p4body"><div className="p4marks">{gantt.marks.map((mark, index) => mark.kind === 'qsel' ? <b className="qsel" style={{ left: percent(mark.left), width: percent(mark.width!) }} key={index} /> : <i className={mark.kind} style={{ left: percent(mark.left) }} key={index} />)}</div>{rows}</div>
        <div className="p4lg"><span><i className="op" />Saturday op</span><span><i className="tr" />Wednesday training</span><span><i className="nw" />Today</span><span className="f" />{statuses.map(([, , name]) => <Status status={name} key={name} />)}</div>
    </div>;
}

export function LoaStrips({ strips, viewer, base, onDelete }: { strips: Strips; viewer: Viewer; base: string; onDelete: () => void }) {
    const rows: ReactNode[] = [];
    for (const row of strips.rows) {
        rows.push(<div className={row.open ? 'qstrip on' : 'qstrip'} style={{ '--sc': paint(row.colour) } as CSSProperties} key={rows.length}><span className="qnm2"><Name row={row} href={row.open ? base : `${base}/whitlock`} />{row.tags ? <small>{row.tags.map((tag, index) => <Fragment key={tag.text}>{index ? ' · ' : null}<span style={{ color: paint(tag.colour) }}>{tag.text}</span></Fragment>)}</small> : null}</span><span className="qcells">{row.cells.map((cell, index) => <i className={cell} key={index} />)}</span></div>);
        if (row.open && row.detail) rows.push(<div className="qstrip qund2" key={rows.length}><LoaCard detail={row.detail} viewer={viewer} onDelete={onDelete} /></div>);
    }
    return <div className="pn qstrips"><div className="qwk">{strips.weeks.map(week => <span key={week}>{week}</span>)}</div><div className="qstrip qsh"><span /><span className="qcells">{strips.head.map((day, index) => <i className={day.cls} key={index}>{day.letter}</i>)}</span></div>{rows}</div>;
}
