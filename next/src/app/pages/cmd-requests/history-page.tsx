import { Fragment, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuthState } from '../../../core/auth-context';
import { Chevron, Expand } from '../../../ui/expand';
import { Pager } from '../../../ui/pager';
import { useApiQuery } from '../../query';
import { QueryView } from '../../states';
import { Change, CommandHeader, TypeTag } from './request-bits';
import { historyPath, historyResult, longDate, sampleHistory, shortDate, type HistoryPage as Page } from './requests-data';
import './cmd-requests.css';

const pageSize = 50;
const count = new Intl.NumberFormat('en-GB');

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
    const go = (target: number) => { setOpen(null); setParams({ ...(filter ? { filter } : {}), page: String(target + 1) }); document.getElementById('main')?.scrollTo(0, 0); };
    return <div className="app-cmdreq history" data-testid="command-requests-history">
        <CommandHeader />
        <div className="cq">
            <div className="cqt"><Link to="/command/requests" className="gb"><i className="mi" aria-hidden="true">arrow_back</i>Requests</Link><label className="inp2"><i className="mi" aria-hidden="true">search</i><input aria-label="Filter by member or type" placeholder="Filter by member or type" value={text} onChange={event => setText(event.target.value)} /></label></div>
            <QueryView query={query} failed="History failed to load" sample={sampleHistory}>{data => <>
                <h2 className="sh">History<small>{count.format(data.totalCount)}</small></h2>
                {data.data.length ? <div className="pn hist">{data.data.map(item => {
                    const result = historyResult(item, accountId);
                    const expanded = open === item.data.id;
                    return <Fragment key={item.data.id}>
                        <button type="button" className={`lrow s74 hsx${expanded ? ' op' : ''}`} aria-expanded={expanded} onClick={() => setOpen(expanded ? null : item.data.id)}><Chevron open={expanded} side /><small>{shortDate(item.data.dateCreated)}</small><span><TypeTag colorKey={item.colorKey} displayType={item.displayType} /></span><b>{item.data.displayRecipient}</b><Change request={item.data} /><span className="res" style={{ color: result.colour }}><i className="mi" aria-hidden="true">{result.icon}</i><span>{result.text}</span></span></button>
                        <Expand open={expanded}><div className="hsd"><div className="rsn">{item.displayReason}</div><div className="mt">{`Asked by ${item.data.displayRequester} on ${longDate(item.data.dateCreated)}`}</div></div></Expand>
                    </Fragment>;
                })}</div> : <div className="pn emp2">{filter ? 'No requests match this filter' : 'No decided requests yet'}</div>}
                <Pager page={page - 1} size={pageSize} total={data.totalCount} onPage={go} />
            </>}</QueryView>
        </div>
    </div>;
}
