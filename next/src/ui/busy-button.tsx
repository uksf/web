import { useId, useMemo, type ButtonHTMLAttributes } from 'react';
import './busy-button.css';

let lastPressed = '';

type BusyButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { busy: boolean; shared?: boolean };

export function BusyButton({ busy, shared = false, disabled, onClick, ...rest }: BusyButtonProps) {
    const id = useId();
    const spins = useMemo(() => busy && (!shared || lastPressed === id), [busy, shared, id]);
    return <button {...rest} disabled={disabled || busy} aria-busy={spins || undefined} onClick={event => { if (shared) lastPressed = id; onClick?.(event); }} />;
}
