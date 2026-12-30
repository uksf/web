import { BusyButton } from '../../../ui/busy-button';
import { useEffect, useRef, useState } from 'react';
import { Change, TypeTag } from './request-bits';
import { canOverride, canReview, reviewerName, reviewState, stamp, type RequestItem } from './requests-data';

export type Decide = (request: RequestItem, state: number, overridden: boolean) => void;
export type Decision = { state: number; overridden: boolean };
export const isDeciding = (decision: Decision | undefined, state: number, overridden: boolean) => decision?.state === state && decision.overridden === overridden;

const reviewIcons: Record<number, [icon: string, className: string]> = { [reviewState.approved]: ['check_circle', 'approved'], [reviewState.rejected]: ['cancel', 'rejected'] };

export function Reviewers({ request, accountId }: { request: RequestItem; accountId: string }) {
    return <>{request.reviews.map(review => {
        const [icon, className] = reviewIcons[review.state] ?? ['schedule', 'pending'];
        return <span key={review.id} className={`rv ${className}${review.id === accountId ? ' me' : ''}`}><i className="mi" aria-label={className}>{icon}</i>{reviewerName(review, accountId)}</span>;
    })}</>;
}

function OverrideMenu({ busy, spin, onPick }: { busy: boolean; spin: boolean; onPick: (state: number) => void }) {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLSpanElement>(null);
    useEffect(() => {
        if (!open) return;
        const outside = (event: PointerEvent) => { if (!ref.current?.contains(event.target as Node)) setOpen(false); };
        const key = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
        document.addEventListener('pointerdown', outside);
        document.addEventListener('keydown', key);
        return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', key); };
    }, [open]);
    const pick = (state: number) => { setOpen(false); onPick(state); };
    return <span className="ovw" ref={ref}>
        <BusyButton busy={busy} spin={spin} type="button" className="gb ovr" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}><i className="mi" aria-hidden="true">gavel</i>Override<i className="mi" aria-hidden="true">arrow_drop_down</i></BusyButton>
        {open ? <span className="cmdreq-menu" role="menu"><button type="button" role="menuitem" onClick={() => pick(reviewState.approved)}><i className="mi" aria-hidden="true">check_circle</i>Override approve</button><button type="button" role="menuitem" onClick={() => pick(reviewState.rejected)}><i className="mi" aria-hidden="true">cancel</i>Override reject</button></span> : null}
    </span>;
}

export function RequestCard({ request, accountId, busy, decision, onDecide }: { request: RequestItem; accountId: string; busy: boolean; decision?: Decision; onDecide: Decide }) {
    const review = canReview(request, accountId);
    const override = canOverride(request, accountId);
    return <article className="pn rqc" aria-label={`${request.displayType} for ${request.data.displayRecipient}`}>
        <div className="rqh"><TypeTag colorKey={request.colorKey} displayType={request.displayType} /><b>{request.data.displayRecipient}</b><span className="f" /><span className="mt">{`${stamp(request.data.dateCreated)} · by ${request.data.displayRequester}`}</span></div>
        <div className="rqb"><Change request={request.data} /><div className="rsn">{request.reasonHidden ? 'Reason hidden' : request.displayReason}</div></div>
        <div className="rqf"><span className="rlb">Reviewers</span><Reviewers request={request} accountId={accountId} /><span className="f" />
            {override ? <OverrideMenu busy={busy} spin={!!decision?.overridden} onPick={state => onDecide(request, state, true)} /> : null}
            {review ? <><BusyButton busy={busy} spin={isDeciding(decision, reviewState.rejected, false)} type="button" className="gb" onClick={() => onDecide(request, reviewState.rejected, false)}><i className="mi" aria-hidden="true">close</i>Reject</BusyButton><BusyButton busy={busy} spin={isDeciding(decision, reviewState.approved, false)} type="button" className="gd" onClick={() => onDecide(request, reviewState.approved, false)}><i className="mi" aria-hidden="true">check</i>Approve</BusyButton></> : null}
        </div>
    </article>;
}
