import { BusyButton } from '../../../ui/busy-button';
import { createPortal } from 'react-dom';
import { useDismiss } from './use-dismiss';
import { Change, TypeTag } from './request-bits';
import { isDeciding, type Decide, type Decision } from './request-card';
import { canOverride, canReview, historyResult, longDate, reviewerName, reviewState, stamp, type HistoryItem, type RequestItem, type Review } from './requests-data';

const reviewLook: Record<number, [icon: string, colour: string, label: string]> = { [reviewState.approved]: ['check_circle', '#8fc79a', 'Approved'], [reviewState.rejected]: ['cancel', '#ef8a80', 'Rejected'] };

function ReviewList({ reviews, accountId }: { reviews: Review[]; accountId: string }) {
    return <><div className="o6l">Reviewers</div><div className="o6r">{reviews.map(review => {
        const [icon, colour, label] = reviewLook[review.state] ?? ['schedule', '#a39880', 'Waiting'];
        return <div key={review.id}><span className="mi" style={{ color: colour }} aria-hidden="true">{icon}</span><span className="f">{reviewerName(review, accountId)}</span><small style={{ color: colour }}>{label}</small></div>;
    })}</div></>;
}

function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: React.ReactNode }) {
    const ref = useDismiss<HTMLDivElement>(onClose);
    return createPortal(<div className="cmdreq-layer cmdreq-sheet">
        <button type="button" className="o6d" aria-label="Close request details" onClick={onClose} />
        <div className="o6p" role="dialog" aria-modal="true" aria-label={label} ref={ref} tabIndex={-1}><span className="o6g" />{children}</div>
    </div>, document.body);
}

export function RequestSheet({ request, accountId, busy, decision, onDecide, onClose }: { request: RequestItem; accountId: string; busy: boolean; decision?: Decision; onDecide: Decide; onClose: () => void }) {
    const review = canReview(request, accountId);
    const override = !review && canOverride(request, accountId);
    return <Sheet label={`${request.displayType} for ${request.data.displayRecipient}`} onClose={onClose}>
        <div className="o6n"><div className="t1"><TypeTag colorKey={request.colorKey} displayType={request.displayType} /></div><div className="o6w">{request.data.displayRecipient}</div><Change request={request.data} /><div className="rsn">{request.reasonHidden ? 'Reason hidden' : request.displayReason}</div><div className="mt">{`Asked by ${request.data.displayRequester}, ${stamp(request.data.dateCreated)}`}</div><ReviewList reviews={request.reviews} accountId={accountId} /></div>
        {review ? <div className="o6a"><BusyButton busy={busy} spin={isDeciding(decision, reviewState.rejected, false)} type="button" className="gb" onClick={() => onDecide(request, reviewState.rejected, false)}>Reject</BusyButton><BusyButton busy={busy} spin={isDeciding(decision, reviewState.approved, false)} type="button" className="gd" onClick={() => onDecide(request, reviewState.approved, false)}>Approve</BusyButton></div> : null}
        {override ? <><div className="o6a"><BusyButton busy={busy} spin={isDeciding(decision, reviewState.rejected, true)} type="button" className="gb" onClick={() => onDecide(request, reviewState.rejected, true)}>Override reject</BusyButton><BusyButton busy={busy} spin={isDeciding(decision, reviewState.approved, true)} type="button" className="gb" onClick={() => onDecide(request, reviewState.approved, true)}>Override approve</BusyButton></div><p>Override decides the request for every reviewer</p></> : null}
    </Sheet>;
}

export function HistorySheet({ item, accountId, onClose }: { item: HistoryItem; accountId: string; onClose: () => void }) {
    const result = historyResult(item, accountId);
    return <Sheet label={`${item.displayType} for ${item.data.displayRecipient}`} onClose={onClose}>
        <div className="o6n"><div className="t1"><TypeTag colorKey={item.colorKey} displayType={item.displayType} /></div><div className="o6w">{item.data.displayRecipient}</div><Change request={item.data} /><div className="o6s" style={{ color: result.colour }}><span className="mi" aria-hidden="true">{result.icon}</span>{result.text}</div><div className="rsn">{item.displayReason}</div><div className="mt">{`Asked by ${item.data.displayRequester}, ${longDate(item.data.dateCreated)}`}</div><ReviewList reviews={item.reviews} accountId={accountId} /></div>
    </Sheet>;
}
