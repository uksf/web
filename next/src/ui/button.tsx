import type { ReactNode } from 'react';
import './button.css';

export type ButtonVariant = 'hero' | 'primary' | 'quiet' | 'danger' | 'danger-fill';

export function Button({ variant = 'primary', children, href, type, disabled, onClick }: { variant?: ButtonVariant; children: ReactNode; href?: string; type?: 'button' | 'submit'; disabled?: boolean; onClick?: () => void }) {
    const className = `ui-btn ${variant}`;
    if (href) return <a className={className} href={href}>{children}</a>;
    if (type) return <button type={type} className={className} disabled={disabled} onClick={onClick}>{children}</button>;
    return <span className={className} role="button">{children}</span>;
}
