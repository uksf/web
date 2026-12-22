import { Change, TypeTag } from './request-bits';
import { reviewState, stamp, type RequestItem } from './requests-data';

const dot: Record<number, string> = { [reviewState.approved]: 'approved', [reviewState.rejected]: 'rejected' };

export function PhoneRequests({ title, empty, items, onOpen }: { title: string; empty: string; items: RequestItem[]; onOpen: (item: RequestItem) => void }) {
    return <section className="pq" aria-label={title}>
        <h2 className="sh">{title}<small>{items.length}</small></h2>
        {items.length ? <div className="pn pqr">{items.map(item => <button type="button" className="lrow s74 p1 stack" key={item.data.id} onClick={() => onOpen(item)}>
            <span className="t1"><TypeTag colorKey={item.colorKey} displayType={item.displayType} /><b>{item.data.displayRecipient}</b><span className="f" /><span className="dots" aria-label={`${item.reviews.filter(review => review.state === reviewState.approved).length} of ${item.reviews.length} approved`}>{item.reviews.map(review => <i key={review.id} className={dot[review.state] ?? 'pending'} />)}</span></span>
            <Change request={item.data} /><small>{`${stamp(item.data.dateCreated)} · by ${item.data.displayRequester}`}</small>
        </button>)}</div> : <div className="pn emp2">{empty}</div>}
    </section>;
}
