import { useState, type ReactNode } from 'react';
import { dayOf, requested, shortDate } from './loa-dates';
import { Status, type RowAccess } from './loa-gantt';
import type { Loa, PagedLoas } from './loa-timeline';
import { Chevron, Expand } from '../../../ui/expand';
import { Pager } from '../../../ui/pager';

function Dates({ loa }: { loa: Loa }) {
    return <span className="p4d">{shortDate(dayOf(loa.start))}<span className="mi" aria-hidden="true">east</span>{shortDate(dayOf(loa.end))}</span>;
}

function Detail({ loa }: { loa: Loa }) {
    return <dl className="loa-detail" data-testid="loa-detail"><div><dt>Requested</dt><dd>{requested(loa.submitted)}</dd></div><div><dt>Reason</dt><dd>{loa.reason}</dd></div></dl>;
}

export function PastLoas({ result, page, pageSize, phone, access, empty, onPage }: { result: PagedLoas; page: number; pageSize: number; phone: boolean; access: RowAccess; empty: ReactNode; onPage: (page: number) => void }) {
    const [open, setOpen] = useState<string | null>(null);
    const rows = result.data.map(loa => {
        const viewable = access.canView(loa);
        const isOpen = open === loa.id && viewable;
        const content = phone
            ? <><span className="p4l1"><b>{loa.name}</b><span className="f" /><Status state={loa.state} /></span><span className="p4l2"><Dates loa={loa} /></span></>
            : <><Chevron open={isOpen} /><Dates loa={loa} /><span className="qpn"><b>{loa.name}</b></span><span className="f" /><Status state={loa.state} /></>;
        const row = 'lrow s42 m56 col p4r';
        return <div key={loa.id} className={isOpen ? 'row-box p4past loa-item on' : 'row-box p4past loa-item'}>
            {viewable ? <button type="button" className={isOpen ? `${row} on` : row} aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : loa.id)}>{content}</button> : <div className={row}>{content}</div>}
            <Expand open={isOpen}><Detail loa={loa} /></Expand>
        </div>;
    });
    return <section className="p4sec" aria-label="Past LOAs">
        <div className="p4sh"><h3>Past</h3><span className="f" /><Pager page={page - 1} size={pageSize} total={result.totalCount} onPage={target => { setOpen(null); onPage(target + 1); }} /></div>
        {result.totalCount ? <div className="pn p4list">{rows}</div> : empty}
    </section>;
}
