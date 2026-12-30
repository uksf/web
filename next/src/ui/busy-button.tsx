import type { ButtonHTMLAttributes } from 'react';
import './busy-button.css';

type BusyButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { busy: boolean; spin?: boolean };

export function BusyButton({ busy, spin = busy, disabled, ...rest }: BusyButtonProps) {
    return <button {...rest} disabled={disabled || busy} aria-busy={spin || undefined} />;
}
