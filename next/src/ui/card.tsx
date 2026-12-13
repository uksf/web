import type { ReactNode } from 'react';

export function Card({ title, children, className = '' }: { title?: string; children: ReactNode; className?: string }) {
    return <section className={`ui-card ${className}`}>{title ? <h2>{title}</h2> : null}{children}</section>;
}

export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
    return <div className={`ui-panel ${className}`}>{children}</div>;
}
