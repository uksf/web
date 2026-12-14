import { Fragment, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuthState } from '../../../core/auth-context';
import { useApiQuery } from '../../query';
import { QueryView } from '../../states';
import { Change, CommandHeader, TypeTag } from './request-bits';
import { historyPath, historyResult, longDate, shortDate, type HistoryPage as Page } from './requests-data';
import './cmd-requests.css';

const pageSize = 50;
const count = new Intl.NumberFormat('en-GB');

function pages(current: number, last: number): (number | null)[] {
    const shown = [...new Set([1, 2, 3, current - 1, current, current + 1, last])].filter(page => page >= 1 && page <= last).sort((a, b) => a - b);
    return shown.flatMap((page, index) => index && page - shown[index - 1] > 1 ? [null, page] : [page]);
}

function Pager({ page, total, link }: { page: number; total: number; link: (page: number) => string }) {
    const last = Math.max(1, Math.ceil(total / pageSize));
    const first = total ? (page - 1) * pageSize + 1 : 0;
    return <nav className="hpg" aria-label="History pages"><span className="lbl">{`${count.format(first)} – ${count.format(Math.min(page * pageSize, total))} of ${count.format(total)}`}</span>
        {page > 1 ? <Link to={link(page - 1)} aria-label="Previous page"><i className="mi" aria-hidden="true">chevron_left</i></Link> : null}
        {pages(page, last).map((item, index) => item === null ? <span key={`gap${index}`}>…</span> : <Link to={link(item)} key={item} className={item === page ? 'on' : undefined} aria-current={item === page ? 'page' : undefined}>{item}</Link>)}
        {page < last ? <Link to={link(page + 1)} aria-label="Next page"><i className="mi" aria-hidden="true">chevron_right</i></Link> : null}
    </nav>;
}

export function HistoryPage() {
    const { account } = useAuthState();
    const accountId = account?.id ?? '';
    const [params, setParams] = useSearchParams();
    const page = Math.max(1, Number(params.get('page')) || 1);
    const filter = params.get('filter') ?? '';
    const [text, setText] = useState(filter);
    const [open, setOpen] = useState<string | null>(null);
    const query = useApiQuery<Page>(historyPath(page, pageSize, filter), { placeholderData: previous => previous });
    useEffect(() => {
        if (text === filter) return;
        const timer = setTimeout(() => setParams(text ? { filter: text } : {}, { replace: true }), 300);
        return () => clearTimeout(timer);
    }, [text, filter, setParams]);
    useEffect(() => setOpen(query.data?.data[0]?.data.id ?? null), [query.data]);
    const link = (target: number) => `?${new URLSearchParams({ ...(filter ? { filter } : {}), page: String(target) })}`;
    return <div className="app-cmdreq history" data-testid="command-requests-history">
        <CommandHeader />
        <div className="cq">
            <div className="cqt"><Link to="/command/requests" className="gb"><i className="mi" aria-hidden="true">arrow_back</i>Requests</Link><label className="inp2"><i className="mi" aria-hidden="true">search</i><input aria-label="Filter by member, type or reviewer" placeholder="Filter by member, type or reviewer" value={text} onChange={event => setText(event.target.value)} /></label></div>
            <QueryView query={query} failed="History failed to load">{data => <>
                <h2 className="sh">History<small>{count.format(data.totalCount)}</small></h2>
                {data.data.length ? <div className="pn hist">{data.data.map(item => {
                    const result = historyResult(item, accountId);
                    const expanded = open === item.data.id;
                    return <Fragment key={item.data.id}>
                        <button type="button" className={`hsx${expanded ? ' op' : ''}`} aria-expanded={expanded} onClick={() => setOpen(expanded ? null : item.data.id)}><i className="mi" aria-hidden="true">{expanded ? 'expand_more' : 'chevron_right'}</i><small>{shortDate(item.data.dateCreated)}</small><span><TypeTag colorKey={item.colorKey} displayType={item.displayType} /></span><b>{item.data.displayRecipient}</b><Change request={item.data} /><span className="res" style={{ color: result.colour }}><i className="mi" aria-hidden="true">{result.icon}</i><span>{result.text}</span></span></button>
                        {expanded ? <div className="hsd"><div className="rsn">{item.displayReason}</div><div className="mt">{`Asked by ${item.data.displayRequester} on ${longDate(item.data.dateCreated)}`}</div></div> : null}
                    </Fragment>;
                })}</div> : <div className="pn emp2">{filter ? 'No requests match this filter' : 'No decided requests yet'}</div>}
                <Pager page={page} total={data.totalCount} link={link} />
            </>}</QueryView>
        </div>
    </div>;
}
