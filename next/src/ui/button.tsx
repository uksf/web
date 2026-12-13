import type { ReactNode } from 'react';

export type ButtonVariant = 'hero' | 'primary' | 'quiet' | 'danger' | 'danger-fill';

export function Button({ variant = 'primary', children, href }: { variant?: ButtonVariant; children: ReactNode; href?: string }) {
    const className = `ui-btn ${variant}`;
    if (href) return <a className={className} href={href}>{children}</a>;
    return <span className={className} role="button">{children}</span>;
}
