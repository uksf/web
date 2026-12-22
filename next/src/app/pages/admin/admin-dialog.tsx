import { useEffect, useId, useRef, type ReactNode } from 'react';

export type Confirm = { title: string; body: ReactNode; action: string; icon?: string; onConfirm: () => void };

export function AdminDialog({ confirm, onClose, children }: { confirm: Confirm; onClose: () => void; children?: ReactNode }) {
    const id = useId();
    const cancel = useRef<HTMLButtonElement>(null);
    useEffect(() => {
        cancel.current?.focus();
        const key = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
        window.addEventListener('keydown', key);
        return () => window.removeEventListener('keydown', key);
    }, [onClose]);
    return <><div className="qov" onClick={onClose} /><div className="qdl" role="dialog" aria-modal="true" aria-labelledby={id}><span className="qic"><i className="mi">{confirm.icon ?? 'build'}</i></span><h3 id={id}>{confirm.title}</h3><p>{confirm.body}</p>{children}<div className="qft"><button type="button" className="qb" ref={cancel} onClick={onClose}>Cancel</button><button type="button" className="qb r" onClick={() => { onClose(); confirm.onConfirm(); }}>{confirm.action}</button></div></div></>;
}
