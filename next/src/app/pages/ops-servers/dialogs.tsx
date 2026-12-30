import { BusyButton } from '../../../ui/busy-button';
import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react';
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

const openModals: RefObject<HTMLDivElement | null>[] = [];

function useModal(onClose: () => void) {
    const ref = useRef<HTMLDivElement>(null);
    const isTop = () => openModals.at(-1) === ref;
    useEscape(() => { if (isTop()) onClose(); });
    useEffect(() => {
        const previous = document.activeElement;
        const dialog = ref.current;
        const buttons = () => Array.from(dialog?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? []);
        openModals.push(ref);
        buttons()[0]?.focus();
        const contain = (event: KeyboardEvent) => {
            if (event.key !== 'Tab' || !isTop()) return;
            const all = buttons();
            const index = all.findIndex(button => button === document.activeElement);
            event.preventDefault();
            all[(index + (event.shiftKey ? all.length - 1 : 1) + (index < 0 && event.shiftKey ? 1 : 0)) % all.length]?.focus();
        };
        document.addEventListener('keydown', contain);
        return () => {
            document.removeEventListener('keydown', contain);
            const wasTop = isTop();
            openModals.splice(openModals.indexOf(ref), 1);
            if (wasTop && previous instanceof HTMLElement) previous.focus();
        };
    }, []);
    return ref;
}

export type Confirm = { icon: string; title: string; lead: string; detail: string; action: string; actionIcon?: string };

export function ConfirmDialog({ confirm, pending = false, onCancel, onConfirm }: { confirm: Confirm; pending?: boolean; onCancel: () => void; onConfirm: () => void }) {
    const title = useId();
    const ref = useModal(onCancel);
    const danger = confirm.icon === 'delete_outline';
    return <>
        <div className="ovl" data-testid="scrim" onClick={onCancel} />
        <DialogLayer><div className="dlg3 cc" role="alertdialog" aria-modal="true" aria-labelledby={title} aria-describedby={`${title}-text`} ref={ref}>
            <span className="cic"><i className={danger ? 'mi dlx' : 'mi'}>{confirm.icon}</i></span><h3 id={title}>{confirm.title}</h3>
            <div className="dbd" id={`${title}-text`}><p className="cbd"><b>{confirm.lead}</b><br />{confirm.detail}</p></div>
            <div className="cft"><button type="button" className="b2" onClick={onCancel}>Cancel</button>
                <BusyButton busy={pending} type="button" className="b1 red" onClick={onConfirm}>{confirm.actionIcon ? <i className="mi" aria-hidden="true">{confirm.actionIcon}</i> : null}{confirm.action}</BusyButton>
            </div>
        </div></DialogLayer>
    </>;
}

export function KillAllDialog({ count, message, targets, onCancel, onKill }: { count: number; message: string; targets: { processId: number; startedAt: string }[]; onCancel: () => void; onKill: () => void }) {
    const title = useId();
    const ref = useModal(onCancel);
    return <><div className="ovl" data-testid="scrim" onClick={onCancel} /><DialogLayer>
        <div className="ovl c154" onClick={event => { if (event.target === event.currentTarget) onCancel(); }}><div className="dlc" role="alertdialog" aria-modal="true" aria-labelledby={title} aria-describedby={`${title}-text`} ref={ref}>
            <span className="ic red"><i className="mi">dangerous</i></span><h3 id={title}>{`Kill all ${count} Arma instances?`}</h3><p id={`${title}-text`}>{message}</p>
            <ul className="rpt">{targets.map(item => <li key={`${item.processId}:${item.startedAt}`}>{`Process ${item.processId}`}</li>)}</ul>
            <div className="dlf row"><button type="button" className="bt s" onClick={onCancel}>Cancel</button>
                <button type="button" className="bt rf" onClick={onKill}>{`Kill ${count} instances`}</button></div>
        </div></div>
    </DialogLayer></>;
}

export function NoticeDialog({ icon, title, children, quiet = false, onClose }: { icon: string; title: string; children?: ReactNode; quiet?: boolean; onClose: () => void }) {
    const id = useId();
    const ref = useModal(onClose);
    return <>
        <div className="ovl" data-testid="scrim" onClick={onClose} />
        <DialogLayer><div className="dlg3 cc" role="dialog" aria-modal="true" aria-labelledby={id} aria-describedby={children ? `${id}-text` : undefined} ref={ref}>
            <span className="cic"><i className="mi">{icon}</i></span><h3 id={id}>{title}</h3>{children ? <div className="dbd" id={`${id}-text`}>{children}</div> : null}
            <div className="cft"><button type="button" className={quiet ? 'b2' : 'b1'} onClick={onClose}>{quiet ? 'Close' : 'OK'}</button></div>
        </div></DialogLayer>
    </>;
}
