import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

export type Confirmation = { title: string; summary: string; detail?: string; members: string[]; secondarySummary?: string; secondaryMembers?: string[]; action: string };

export function ConfirmDialog({ confirmation, pending, onConfirm, onClose }: { confirmation: Confirmation; pending: boolean; onConfirm: () => void; onClose: () => void }) {
    const cancel = useRef<HTMLButtonElement>(null);
    useEffect(() => {
        cancel.current?.focus();
        const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [onClose]);
    const { title, summary, detail, members, secondarySummary, secondaryMembers = [], action } = confirmation;
    return createPortal(<div className="command-org app-command-layer">
        <div className="ovl" data-testid="overlay" onClick={onClose} />
        <div className="dlg3 cc" role="dialog" aria-modal="true" aria-labelledby="command-confirm-title">
            <span className="cic"><i className="mi dlx">delete_outline</i></span>
            <h3 id="command-confirm-title">{title}</h3>
            <div className="dbd">
                <p className="cbd">{detail ? <><b>{summary}</b><br />{detail}</> : summary}</p>
                {members.length ? <div className="who">{members.map(member => <span key={member}>{member}</span>)}</div> : null}
                {secondarySummary ? <><p className="cbd"><b>{secondarySummary}</b></p><div className="who">{secondaryMembers.map(member => <span key={member}>{member}</span>)}</div></> : null}
            </div>
            <div className="cft">
                <button ref={cancel} type="button" className="gb" onClick={onClose}>Cancel</button>
                <button type="button" className="gr2" disabled={pending} onClick={onConfirm}><i className="mi">delete_outline</i>{action}</button>
            </div>
        </div>
    </div>, document.body);
}

export function holdersSummary(count: number, noun: string, detail: string): Pick<Confirmation, 'summary' | 'detail'> {
    if (!count) return { summary: `No members have this ${noun}` };
    return { summary: `${count} ${count === 1 ? 'member has' : 'members have'} this ${noun}`, detail };
}
