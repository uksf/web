import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react';
import type { DialogTone } from '../dialog-types';
import { BusyButton } from './busy-button';

export function useDialogFocus(active: boolean, onDismiss?: () => void) {
    const ref = useRef<HTMLDivElement>(null);
    const dismiss = useRef(onDismiss);
    dismiss.current = onDismiss;
    useEffect(() => {
        if (!active) return;
        const previous = document.activeElement;
        ref.current?.focus();
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') dismiss.current?.();
        };
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('keydown', onKey);
            if (previous instanceof HTMLElement) previous.focus();
        };
    }, [active]);
    return ref;
}

export function DialogActions({ actions }: { actions: { label: string; tone: string; busy?: boolean; onClick?: () => void }[] }) {
    return <div className="qft">{actions.map(action => <BusyButton type="button" className={`qb ${action.tone}`} key={action.label} busy={!!action.busy} onClick={action.onClick}>{action.label}</BusyButton>)}</div>;
}

export function DialogFrame({ title, icon, tone, scrim = false, interactive = false, onDismiss, children }: {
    title: ReactNode;
    icon: string;
    tone: DialogTone;
    scrim?: boolean;
    interactive?: boolean;
    onDismiss?: () => void;
    children: ReactNode;
}) {
    const id = useId();
    const ref = useDialogFocus(interactive, onDismiss) as RefObject<HTMLDivElement>;
    return <>
        {scrim ? <div className="qscr" /> : null}
        <div className="qdl" role="dialog" aria-modal={interactive ? true : undefined} aria-labelledby={id} tabIndex={interactive ? -1 : undefined} ref={ref}>
            <span className={`qic ${tone}`}><i className="qmi">{icon}</i></span>
            <h3 id={id}>{title}</h3>
            {children}
        </div>
    </>;
}
