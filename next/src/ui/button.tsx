import type { ReactNode } from 'react';
import { BusyButton } from './busy-button';
import './button.css';

export type ButtonVariant = 'hero' | 'primary' | 'quiet' | 'danger' | 'danger-fill';

export function Button({ variant = 'primary', children, href, type, disabled, busy = false, spin = busy, onClick }: { variant?: ButtonVariant; children: ReactNode; href?: string; type?: 'button' | 'submit'; disabled?: boolean; busy?: boolean; spin?: boolean; onClick?: () => void }) {
    const className = `ui-btn ${variant}`;
    if (href) return <a className={className} href={href}>{children}</a>;
    if (type) return <BusyButton type={type} className={className} disabled={disabled} busy={busy} spin={spin} onClick={onClick}>{children}</BusyButton>;
    return <span className={className} role="button">{children}</span>;
}
