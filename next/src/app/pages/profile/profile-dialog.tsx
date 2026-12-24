import { useEffect, useId, useRef, type FormEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

type Tone = 'gold' | 'green' | 'red';

export function ProfileDialog({ icon, tone = 'gold', title, onClose, onSubmit, confirm = false, children }: { icon: string; tone?: Tone; title: string; onClose: () => void; onSubmit?: () => void; confirm?: boolean; children: ReactNode }) {
    const id = useId();
    const ref = useRef<HTMLFormElement>(null);
    const close = useRef(onClose);
    close.current = onClose;
    useEffect(() => {
        const previous = document.activeElement;
        const first = ref.current?.querySelector<HTMLElement>('input, [role="combobox"]');
        (first ?? ref.current)?.focus();
        const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape' && !event.defaultPrevented) close.current(); };
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('keydown', onKey);
            if (previous instanceof HTMLElement) previous.focus();
        };
    }, []);
    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        onSubmit?.();
    };
    return createPortal(<div className="prof-ovl" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
        <form className={confirm ? 'dlg cc' : 'dlg c'} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} ref={ref} onSubmit={submit} noValidate>
            <span className={confirm ? 'cic' : `dic ${tone}`}><i className="mi" aria-hidden="true">{icon}</i></span>
            <h3 id={id}>{title}</h3>
            {children}
        </form>
    </div>, document.body);
}

export function DialogButtons({ children }: { children: ReactNode }) {
    return <div className="dbt">{children}</div>;
}

export function CancelButton({ label = 'Cancel', onClick }: { label?: string; onClick: () => void }) {
    return <button type="button" className="btn q sm" onClick={onClick}>{label}</button>;
}

export function ConfirmProfileDialog({ icon, title, body, confirmLabel, cancelLabel, destructive = false, onConfirm, onClose }: { icon: string; title: string; body: ReactNode; confirmLabel: string; cancelLabel?: string; destructive?: boolean; onConfirm: () => void; onClose: () => void }) {
    return <ProfileDialog icon={icon} title={title} confirm={destructive} onClose={onClose} onSubmit={onConfirm}>
        <p className={destructive ? 'cbd' : undefined}>{body}</p>
        <DialogButtons><CancelButton label={cancelLabel} onClick={onClose} /><button className="btn sm" type="submit">{confirmLabel}</button></DialogButtons>
    </ProfileDialog>;
}
