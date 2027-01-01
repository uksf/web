import { RetryButton } from '../../../ui/retry-button';
import { BusyButton } from '../../../ui/busy-button';
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { returnFocus } from './return-focus';

export type Confirmation = { title: string; summary: string; detail?: string; members: string[]; secondarySummary?: string; secondaryMembers?: string[]; action: string };

type CensusState = { isPending: boolean; isError: boolean; data?: { data: unknown[]; totalCount: number }; refetch: () => unknown };

export function ConfirmDialog({ confirmation, pending, spin = pending, census, onConfirm, onClose }: { confirmation: Confirmation; pending: boolean; spin?: boolean; census?: CensusState; onConfirm: () => void; onClose: () => void }) {
    const cancel = useRef<HTMLButtonElement>(null);
    useEffect(() => {
        const previous = document.activeElement;
        cancel.current?.focus();
        return () => returnFocus(previous);
    }, []);
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [onClose]);
    const { title, summary, detail, members, secondarySummary, secondaryMembers = [], action } = confirmation;
    const incomplete = census?.data && census.data.data.length < census.data.totalCount;
    return createPortal(<div className="command-org app-command-layer">
        <div className="ovl" data-testid="overlay" onClick={onClose} />
        <div className="dlg3 cc" role="dialog" aria-modal="true" aria-labelledby="command-confirm-title">
            <span className="cic"><i className="mi dlx">delete_outline</i></span>
            <h3 id="command-confirm-title">{title}</h3>
            <div className="dbd">
                {census?.isPending ? <p>Loading member data</p> : census?.isError ? <div role="alert">Member data did not load <RetryButton onRetry={() => census.refetch()}>Try again</RetryButton></div> : incomplete ? <p role="alert">Member data is incomplete; deletion is unavailable</p> : <>
                    <p className="cbd">{detail ? <><b>{summary}</b><br />{detail}</> : summary}</p>
                    {members.length ? <div className="who">{members.map(member => <span key={member}>{member}</span>)}</div> : null}
                    {secondarySummary ? <><p className="cbd"><b>{secondarySummary}</b></p><div className="who">{secondaryMembers.map(member => <span key={member}>{member}</span>)}</div></> : null}
                </>}
            </div>
            <div className="cft">
                <button ref={cancel} type="button" className="gb" onClick={onClose}>Cancel</button>
                <BusyButton busy={pending} spin={spin} type="button" className="gr2" disabled={census?.isPending || census?.isError || Boolean(incomplete)} onClick={onConfirm}><i className="mi">delete_outline</i>{action}</BusyButton>
            </div>
        </div>
    </div>, document.body);
}

export function holdersSummary(count: number, noun: string, detail: string): Pick<Confirmation, 'summary' | 'detail'> {
    if (!count) return { summary: `No members have this ${noun}` };
    return { summary: `${count} ${count === 1 ? 'member has' : 'members have'} this ${noun}`, detail };
}
