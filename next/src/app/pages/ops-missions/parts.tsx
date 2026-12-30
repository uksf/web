import { useEffect, useRef, useState, type ReactNode } from 'react';
import { usePhone } from '../../shell/use-phone';
import { Link } from 'react-router-dom';
import { DeleteDialog, Icon } from '../../../ops-missions-bits';
import type { IntelPage } from './data';

export function Body({ children, dialog, flat = false }: { children: ReactNode; dialog?: ReactNode; flat?: boolean }) {
    const page = flat ? <div className="cq">{children}</div> : <div className="cl3"><div className="cq">{children}</div></div>;
    return <div className="p1body"><div className="cl3">{dialog ? <div className="rel">{page}{dialog}</div> : page}</div></div>;
}

export function LinkButton({ kind, icon, label, to, small = false, after = false }: { kind: 'b1' | 'b2'; icon?: string; label: string; to: string; small?: boolean; after?: boolean }) {
    return <Link className={small ? `${kind} sm` : kind} to={to}>{icon && !after ? <Icon name={icon} /> : null}{label}{icon && after ? <Icon name={icon} /> : null}</Link>;
}

export function StateCard({ icon, title, detail, action }: { icon: string; title: string; detail: string; action?: ReactNode }) {
    return <div className="pn nf" data-state="empty"><Icon name={icon} className="big" /><b>{title}</b><span>{detail}</span>{action}</div>;
}

export function Gallery<T>({ title, items, render, empty, extra, initial = 0 }: { title: string; items: T[]; render: (item: T) => ReactNode; empty: ReactNode; extra?: ReactNode; initial?: number }) {
    const phone = usePhone();
    const gallery = useRef<HTMLDivElement>(null);
    const [selected, setSelected] = useState(Math.max(0, initial));
    const [start, setStart] = useState(0);
    useEffect(() => {
        if (!phone || !gallery.current) return;
        const container = gallery.current;
        const card = container.querySelector<HTMLElement>('.gal > .pn');
        if (card) container.scrollLeft = selected * (card.offsetWidth + 12);
    }, [phone, selected]);
    if (phone) return <>
        <div className="sec2"><h4>{title}</h4>{extra}{items.length ? <><span className="f" /><span className="cnt">{`${selected + 1} of ${items.length}`}</span></> : null}</div>
        {items.length ? <><div className="galw phone-gallery" ref={gallery} onScroll={event => {
            const card = event.currentTarget.querySelector<HTMLElement>('.gal > .pn');
            if (card) setSelected(Math.min(items.length - 1, Math.round(event.currentTarget.scrollLeft / (card.offsetWidth + 12))));
        }}><div className="gal">{items.map(render)}</div></div>
            <div className="gallery-dots" aria-label={`${title} pages`}>{items.map((_, index) =>
            <button type="button" key={index} aria-label={`${title} ${index + 1}`} aria-current={index === selected ? 'true' : undefined} onClick={() => setSelected(index)} />)}</div></>
            : empty}
    </>;

    const size = 3;
    const last = Math.max(0, items.length - size);
    const from = Math.min(start, last);
    const shown = items.slice(from, from + size);
    const peek = items.slice(from, from + size + 1);
    return <>
        <div className="sec2"><h4>{title}</h4>{extra}
            {items.length ? <><span className="f" /><span className="cnt">{`${from + 1} – ${from + shown.length} of ${items.length}`}</span>
            <span className="arr"><button type="button" className={from ? '' : 'off'} aria-label={`Earlier ${title.toLowerCase()}`} disabled={!from} onClick={() => setStart(Math.max(0, from - size))}><Icon name="chevron_left" /></button>
            <button type="button" className={from < last ? '' : 'off'} aria-label={`Later ${title.toLowerCase()}`} disabled={from >= last}
                onClick={() => setStart(Math.min(last, from + size))}><Icon name="chevron_right" /></button></span></> : null}</div>
        {items.length ? <div className="galw"><div className="gal">{peek.map(render)}</div></div> : empty}
    </>;
}

export function IntelList({ pages, base, tag }: { pages: IntelPage[]; base: string; tag?: string }) {
    if (!pages.length) return <div className="pn ilist empty"><span className="emp eic"><Icon name="menu_book" />No intel pages</span></div>;
    return <div className="pn ilist">
        {pages.map(page => <Link className="lrow s74 m56" to={`${base}/intel/${page.id}`} key={page.id}><Icon name="menu_book" /><span>{page.title}</span>
        {tag ? <span className="tg">{tag}</span> : <Icon name="chevron_right" />}</Link>)}</div>;
}

export function ConfirmDelete({ title, summary, detail, names, action, pending, spin, onCancel, onConfirm }:
    { title: string; summary: string; detail?: string; names?: string[]; action: string;
    pending?: boolean; spin?: boolean; onCancel: () => void; onConfirm: () => void }) {
    useEffect(() => {
        const key = (event: KeyboardEvent) => { if (event.key === 'Escape') onCancel(); };
        document.addEventListener('keydown', key);
        return () => document.removeEventListener('keydown', key);
    }, [onCancel]);
    return <><div className="ovl" data-testid="scrim" onClick={onCancel} />
        <DeleteDialog title={title} summary={summary} detail={detail} names={names} action={action} busy={pending} spin={spin}
        onCancel={onCancel} onConfirm={onConfirm} /></>;
}
