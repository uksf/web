import { SkeletonOf } from '../../skeleton';
import { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApiQuery } from '../../query';
import { Change, ResultIcon, Sentence, TypeTag } from './request-bits';
import { historyNames, historyPath, historyResult, shortDate, type HistoryItem, type HistoryPage } from './requests-data';

export const recentPath = historyPath(1, 20, '');

const pageBottom = 32;
const shortest = 320;

function useFillHeight() {
    const ref = useRef<HTMLElement>(null);
    const [height, setHeight] = useState<number>();
    useLayoutEffect(() => {
        const wide = matchMedia('(min-width: 1024px)');
        const fit = () => {
            const top = ref.current ? ref.current.getBoundingClientRect().top + scrollY : 0;
            setHeight(wide.matches ? Math.max(shortest, innerHeight - top - pageBottom) : undefined);
        };
        fit();
        addEventListener('resize', fit);
        return () => removeEventListener('resize', fit);
    }, []);
    return { ref, height };
}

const detail = (item: HistoryItem, accountId: string) => [historyResult(item, accountId).word, shortDate(item.data.dateCreated), historyNames(item, accountId)].filter(Boolean).join(' · ');

export function HistorySide({ accountId }: { accountId: string }) {
    const query = useApiQuery<HistoryPage>(recentPath);
    const items = query.data?.data ?? [];
    const { ref, height } = useFillHeight();
    return <section className="hcol" aria-label="History" ref={ref} style={{ height }}>
        <h2 className="sh">History</h2>
        {query.isPending ? <div className="pn hli-empty"><span className="skl" /></div>
            : query.isError ? <div className="pn hli-empty">History is unavailable</div>
                : items.length ? <div className="pn hlist">{items.map(item => <div className="lrow s74 t56 hli" key={item.data.id}><ResultIcon item={item} accountId={accountId} /><div><Sentence item={item} /><div className="sub">{detail(item, accountId)}</div></div></div>)}</div>
                    : <div className="pn hli-empty">No decided requests yet</div>}
        <Link to="/command/requests/history" className="hmore">All history</Link>
    </section>;
}

export function HistoryRows({ accountId, onOpen }: { accountId: string; onOpen: (item: HistoryItem) => void }) {
    const query = useApiQuery<HistoryPage>(recentPath);
    const items = (query.data?.data ?? []).slice(0, 3);
    return <section className="pq" aria-label="History">
        <h2 className="sh">History</h2>
        {items.length ? <div className="pn pqr">{items.map(item => <button type="button" className="lrow s74 p1 stack" key={item.data.id} onClick={() => onOpen(item)}><span className="t1"><TypeTag colorKey={item.colorKey} displayType={item.displayType} /><b>{item.data.displayRecipient}</b><span className="f" /><ResultIcon item={item} accountId={accountId} /></span><Change request={item.data} /><small>{detail(item, accountId)}</small></button>)}</div>
            : query.isPending ? <div className="pn"><SkeletonOf shape="lines" label="Loading history" /></div> : <div className="pn emp2">{query.isError ? 'History is unavailable' : 'No decided requests yet'}</div>}
        <Link to="/command/requests/history" className="hmore">All history</Link>
    </section>;
}
