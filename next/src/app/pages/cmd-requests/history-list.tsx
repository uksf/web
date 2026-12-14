import { Link } from 'react-router-dom';
import { useApiQuery } from '../../query';
import { Change, ResultIcon, Sentence, TypeTag } from './request-bits';
import { historyNames, historyPath, historyResult, shortDate, type HistoryItem, type HistoryPage } from './requests-data';

export const recentPath = historyPath(1, 5, '');

const detail = (item: HistoryItem, accountId: string) => [historyResult(item, accountId).word, shortDate(item.data.dateCreated), historyNames(item, accountId)].filter(Boolean).join(' · ');

export function HistorySide({ accountId }: { accountId: string }) {
    const query = useApiQuery<HistoryPage>(recentPath);
    const items = query.data?.data ?? [];
    return <section className="hcol" aria-label="History">
        <h2 className="sh">History</h2>
        {query.isPending ? <div className="pn hli-empty"><span className="skl" /></div>
            : query.isError ? <div className="pn hli-empty">History is unavailable</div>
                : items.length ? <div className="pn hlist">{items.map(item => <div className="hli" key={item.data.id}><ResultIcon item={item} accountId={accountId} /><div><Sentence item={item} /><div className="sub">{detail(item, accountId)}</div></div></div>)}</div>
                    : <div className="pn hli-empty">No decided requests yet</div>}
        <Link to="/command/requests/history" className="hmore">All history</Link>
    </section>;
}

export function HistoryRows({ accountId, onOpen }: { accountId: string; onOpen: (item: HistoryItem) => void }) {
    const query = useApiQuery<HistoryPage>(recentPath);
    const items = (query.data?.data ?? []).slice(0, 3);
    return <section className="pq" aria-label="History">
        <h2 className="sh">History</h2>
        {items.length ? <div className="pn pqr">{items.map(item => <button type="button" key={item.data.id} onClick={() => onOpen(item)}><span className="t1"><TypeTag colorKey={item.colorKey} displayType={item.displayType} /><b>{item.data.displayRecipient}</b><span className="f" /><ResultIcon item={item} accountId={accountId} /></span><Change request={item.data} /><small>{detail(item, accountId)}</small></button>)}</div>
            : <div className="pn emp2">{query.isError ? 'History is unavailable' : query.isPending ? 'Loading history' : 'No decided requests yet'}</div>}
        <Link to="/command/requests/history" className="hmore">All history</Link>
    </section>;
}
