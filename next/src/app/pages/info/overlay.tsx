import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import '../../../ui/select.css';
import { ConfirmDialog } from '../../../ui/confirm-dialog';

export function useDismiss<T extends HTMLElement>(open: boolean, onDismiss: () => void) {
    const ref = useRef<T>(null);
    const latest = useRef(onDismiss);
    latest.current = onDismiss;
    useEffect(() => {
        if (!open) return;
        const key = (event: KeyboardEvent) => { if (event.key === 'Escape') latest.current(); };
        const pointer = (event: PointerEvent) => { if (ref.current && event.target instanceof Node && !ref.current.contains(event.target)) latest.current(); };
        document.addEventListener('keydown', key);
        document.addEventListener('pointerdown', pointer);
        return () => {
            document.removeEventListener('keydown', key);
            document.removeEventListener('pointerdown', pointer);
        };
    }, [open]);
    return ref;
}

export function Modal({ label, className, onClose, children, form }: { label: string; className: string; onClose: () => void; children: ReactNode; form?: () => void }) {
    const latest = useRef(onClose);
    latest.current = onClose;
    useEffect(() => {
        const key = (event: KeyboardEvent) => {
            if (event.key !== 'Escape' || document.querySelector('[role="listbox"]')) return;
            latest.current();
        };
        document.addEventListener('keydown', key);
        return () => document.removeEventListener('keydown', key);
    }, []);
    const close = () => latest.current();
    return createPortal(<div className="info info-layer">
        <div className="ovl" data-testid="overlay" onClick={close} />
        {form
            ? <form className={className} role="dialog" aria-modal="true" aria-label={label} onSubmit={event => { event.preventDefault(); form(); }}>{children}</form>
            : <div className={className} role="dialog" aria-modal="true" aria-label={label}>{children}</div>}
    </div>, document.body);
}

export function MenuItems({ label, onClose, items }: { label: string; onClose: () => void; items: { icon: string; label: string; danger?: boolean; onClick: () => void }[] }) {
    const ref = useDismiss<HTMLDivElement>(true, onClose);
    useEffect(() => { ref.current?.querySelector<HTMLButtonElement>('button')?.focus(); }, [ref]);
    return <div className="mnu" role="menu" aria-label={label} ref={ref}>{items.map(item => <button type="button" role="menuitem" key={item.label} className={item.danger ? 'dng' : ''} onClick={() => { onClose(); item.onClick(); }}><i className="mi">{item.icon}</i>{item.label}</button>)}</div>;
}

export function Confirm({ title, body, confirm, onConfirm, onCancel }: { title: string; body: string; confirm: string; onConfirm: () => void; onCancel: () => void }) {
    return createPortal(<div className="dialogs app-dialogs info-confirm"><ConfirmDialog title={title} body={body} confirmLabel={confirm} destructive scrim interactive onConfirm={onConfirm} onCancel={onCancel} /></div>, document.body);
}
