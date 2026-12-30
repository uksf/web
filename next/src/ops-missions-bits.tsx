import { BusyButton } from './ui/busy-button';
import type { CSSProperties, ReactNode } from 'react';
import { ConfirmDialog } from './ui/confirm-dialog';

export type Status = 'Current' | 'Upcoming' | 'Past' | 'Scheduled' | 'Next' | 'Complete';

const statusColour: Record<Status, string> = { Current: '#5aa0f0', Upcoming: '#e0c27a', Past: '#8a8272', Scheduled: '#e0c27a', Next: '#5aa0f0', Complete: '#6cbf84' };

export const Icon = ({ name, className }: { name: string; className?: string }) => <i className={className ? `mi ${className}` : 'mi'}>{name}</i>;

export function Pill({ status, tone = status, label = status }: { status: Status; tone?: Status; label?: string }) {
    return <span className="stp" style={{ '--c': statusColour[tone] } as CSSProperties}><i />{label}</span>;
}

export function Picker({ label, value, href, empty = false, open = false, className }: Crumb) {
    const name = ['pk', empty ? 'ph' : '', open ? 'open' : '', className ?? ''].filter(Boolean).join(' ');
    const body = <><span><small>{label}</small><b>{value}</b></span><Icon name="expand_more" /></>;
    return open ? <button type="button" className={name} aria-expanded="true" aria-haspopup="menu">{body}</button> : <a className={name} href={href}>{body}</a>;
}

export type Crumb = { label: string; value: string; href?: string; empty?: boolean; open?: boolean; className?: string };

export type MenuItem = { name: string; detail: string; status: Status; tone?: Status; on?: boolean; href: string };

export function PickerMenu({ left, all, allHref, heading, items }: { left: number; all: string; allHref: string; heading: string; items: MenuItem[] }) {
    return (
        <div className="menu" style={{ left }} role="menu">
            <a className="al" href={allHref} role="menuitem"><Icon name="view_list" /><b>{all}</b><Icon name="chevron_right" className="r" /></a>
            <hr />
            <span className="k">{heading}</span>
            {items.map(item => <a className={item.on ? 'on' : ''} href={item.href} role="menuitem" key={item.name}><b>{item.name}</b><small>{item.detail}</small><Pill status={item.status} tone={item.tone} /></a>)}
        </div>
    );
}

export function PickerBar({ crumbs, children, after }: { crumbs: Crumb[]; children?: ReactNode; after?: ReactNode }) {
    return (
        <div className="nav">
            {crumbs.map((crumb, index) => [index ? <Icon name="chevron_right" className="sep" key={`s${index}`} /> : null, <Picker {...crumb} key={crumb.label} />])}
            {children}
            {after}
        </div>
    );
}

export function CampaignBody({ children, dialog, flat = false }: { children: ReactNode; dialog?: ReactNode; flat?: boolean }) {
    const page = flat ? <div className="cq">{children}</div> : <div className="cl3"><div className="cq">{children}</div></div>;
    return <div className="p1body"><div className="cl3">{dialog ? <div className="rel">{page}<div className="ovl" />{dialog}</div> : page}</div></div>;
}

const dialogPlace: CSSProperties = { width: 460, marginLeft: -188 };

export function DeleteDialog({ title, summary, detail, names, action, busy = false, spin = busy, onCancel, onConfirm }: { title: string; summary: string; detail?: string; names?: string[]; action: string; busy?: boolean; spin?: boolean; onCancel?: () => void; onConfirm?: () => void }) {
    return (
        <div className="dlg3 cc" style={dialogPlace} role="dialog" aria-modal="true" aria-labelledby="ops-delete-title">
            <span className="cic"><Icon name="delete_outline" className="dlx" /></span>
            <h3 id="ops-delete-title">{title}</h3>
            <div className="dbd"><p className="cbd"><b>{summary}</b>{detail ? <><br />{detail}</> : null}</p>{names ? <div className="who">{names.map(name => <span key={name}>{name}</span>)}</div> : null}</div>
            <div className="cft"><button type="button" className="b2" onClick={onCancel}>Cancel</button><BusyButton type="button" className="b1 red" busy={busy} spin={spin} onClick={onConfirm}><Icon name="delete_outline" />{action}</BusyButton></div>
        </div>
    );
}

export function Section({ title, children }: { title: string; children?: ReactNode }) {
    return <div className="sec2"><h4>{title}</h4>{children}</div>;
}

export function Facts({ items, style }: { items: [string, string, CSSProperties?][]; style?: CSSProperties }) {
    return <div className="facts" style={style}>{items.map(([icon, text, itemStyle]) => <span style={itemStyle} key={icon + text}><Icon name={icon} />{text}</span>)}</div>;
}

export function ButtonLink({ kind, icon, label, href, small = false, after = false, off = false, title }: { kind: 'b1' | 'b2'; icon?: string; label: string; href?: string; small?: boolean; after?: boolean; off?: boolean; title?: string }) {
    const name = [kind, small ? 'sm' : '', off ? 'off' : ''].filter(Boolean).join(' ');
    return <a className={name} href={href} title={title}>{icon && !after ? <Icon name={icon} /> : null}{label}{icon && after ? <Icon name={icon} /> : null}</a>;
}

export function Pager({ range }: { range: string }) {
    return <><span className="f" /><span className="cnt">{range}</span><span className="arr"><a className="off"><Icon name="chevron_left" /></a><a><Icon name="chevron_right" /></a></span></>;
}

export function StateCard({ icon, title, detail, action }: { icon: string; title: string; detail: string; action: ReactNode }) {
    return <div className="pn nf"><Icon name={icon} className="big" /><b>{title}</b><span>{detail}</span>{action}</div>;
}

export function ConfirmOverlay({ title, detail, action, busy, onCancel, onConfirm }: { title: string; detail: string; action: string; busy?: boolean; onCancel?: () => void; onConfirm?: () => void }) {
    return <ConfirmDialog title={title} body={detail} confirmLabel={action} destructive scrim interactive busy={busy} onCancel={onCancel} onConfirm={onConfirm} />;
}
