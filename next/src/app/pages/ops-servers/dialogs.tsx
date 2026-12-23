import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

function DialogLayer({ children }: { children: ReactNode }) {
    return createPortal(<div className="ops-servers ops-page ops-dialog-layer">{children}</div>, document.body);
}

export function useEscape(onClose: () => void) {
    const latest = useRef(onClose);
    latest.current = onClose;
    useEffect(() => {
        const close = (event: KeyboardEvent) => { if (event.key === 'Escape') latest.current(); };
        document.addEventListener('keydown', close);
        return () => document.removeEventListener('keydown', close);
    }, []);
}

export type Confirm = { icon: string; title: string; lead: string; detail: string; action: string; actionIcon?: string };

export function ConfirmDialog({ confirm, pending = false, onCancel, onConfirm }: { confirm: Confirm; pending?: boolean; onCancel: () => void; onConfirm: () => void }) {
    const title = useId();
    useEscape(onCancel);
    const danger = confirm.icon === 'delete_outline';
    return <>
        <div className="ovl" data-testid="scrim" onClick={onCancel} />
        <DialogLayer><div className="dlg3 cc" role="alertdialog" aria-modal="true" aria-labelledby={title}>
            <span className="cic"><i className={danger ? 'mi dlx' : 'mi'}>{confirm.icon}</i></span><h3 id={title}>{confirm.title}</h3>
            <div className="dbd"><p className="cbd"><b>{confirm.lead}</b><br />{confirm.detail}</p></div>
            <div className="cft"><button type="button" className="b2" onClick={onCancel}>Cancel</button>
                <button type="button" className="b1 red" disabled={pending} onClick={onConfirm} autoFocus>{confirm.actionIcon ? <i className="mi">{confirm.actionIcon}</i> : null}{confirm.action}</button>
            </div>
        </div></DialogLayer>
    </>;
}

export function KillAllDialog({ count, message, targets, onCancel, onKill }: { count: number; message: string; targets: { processId: number; startedAt: string }[]; onCancel: () => void; onKill: () => void }) {
    const title = useId();
    useEscape(onCancel);
    return <><div className="ovl" data-testid="scrim" onClick={onCancel} /><DialogLayer>
        <div className="ovl c154" onClick={event => { if (event.target === event.currentTarget) onCancel(); }}><div className="dlc" role="alertdialog" aria-modal="true" aria-labelledby={title}>
            <span className="ic red"><i className="mi">dangerous</i></span><h3 id={title}>{`Kill all ${count} Arma instances?`}</h3><p>{message}</p>
            <ul className="rpt">{targets.map(item => <li key={`${item.processId}:${item.startedAt}`}>{`Process ${item.processId}`}</li>)}</ul>
            <div className="dlf row"><button type="button" className="bt s" onClick={onCancel}>Cancel</button>
                <button type="button" className="bt rf" onClick={onKill} autoFocus>{`Kill ${count} instances`}</button></div>
        </div></div>
    </DialogLayer></>;
}

export function NoticeDialog({ icon, title, children, quiet = false, onClose }: { icon: string; title: string; children?: ReactNode; quiet?: boolean; onClose: () => void }) {
    const id = useId();
    useEscape(onClose);
    return <>
        <div className="ovl" data-testid="scrim" onClick={onClose} />
        <DialogLayer><div className="dlg3 cc" role="dialog" aria-modal="true" aria-labelledby={id}>
            <span className="cic"><i className="mi">{icon}</i></span><h3 id={id}>{title}</h3>{children ? <div className="dbd">{children}</div> : null}
            <div className="cft"><button type="button" className={quiet ? 'b2' : 'b1'} onClick={onClose} autoFocus>{quiet ? 'Close' : 'OK'}</button></div>
        </div></DialogLayer>
    </>;
}
