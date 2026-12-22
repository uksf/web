import { useState, type ReactNode } from 'react';
import { dayOf, shortDate } from './loa-dates';
import { LoaCard, Status, type RowAccess } from './loa-gantt';
import type { Loa, PagedLoas } from './loa-timeline';
import { Pager } from './personnel-frame';

function Dates({ loa }: { loa: Loa }) {
    return <span className="p4d">{shortDate(dayOf(loa.start))}<span className="mi" aria-hidden="true">east</span>{shortDate(dayOf(loa.end))}</span>;
}

export function PastLoas({ result, page, pageSize, phone, access, empty, onPage }: { result: PagedLoas; page: number; pageSize: number; phone: boolean; access: RowAccess; empty: ReactNode; onPage: (page: number) => void }) {
    const [open, setOpen] = useState<string | null>(null);
    const first = (page - 1) * pageSize;
    const rows = result.data.map(loa => {
        const viewable = access.canView(loa);
        const isOpen = open === loa.id && viewable;
        const content = phone
            ? <><span className="p4l1"><b>{loa.name}</b><span className="f" /><Status state={loa.state} /></span><span className="p4l2"><Dates loa={loa} /></span></>
            : <><span className="mi" aria-hidden="true">{isOpen ? 'expand_less' : 'expand_more'}</span><Dates loa={loa} /><span className="qpn"><b>{loa.name}</b></span><span className="f" /><Status state={loa.state} /></>;
        const row = 'lrow s42 m56 col nest p4r';
        return <div key={loa.id} className={isOpen ? 'p4past on' : 'p4past'}>
            {viewable ? <button type="button" className={isOpen ? `${row} on` : row} aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : loa.id)}>{content}</button> : <div className={row}>{content}</div>}
            {isOpen ? <LoaCard loa={loa} deletable={false} /> : null}
        </div>;
    });
    return <section className="p4sec" aria-label="Past LOAs">
        <div className="p4sh"><h3>Past</h3><span className="f" /><Pager start={first + 1} end={first + result.data.length} total={result.totalCount} onPrevious={() => { setOpen(null); onPage(page - 1); }} onNext={() => { setOpen(null); onPage(page + 1); }} /></div>
        {result.totalCount ? <div className="pn p4list">{rows}</div> : empty}
    </section>;
}
