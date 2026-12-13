import type { ReactNode } from 'react';

export function Chip({ kind = 'state', tone = 'neutral', icon, children }: { kind?: 'state' | 'square' | 'count'; tone?: 'neutral' | 'gold' | 'ok' | 'pending'; icon?: string; children: ReactNode }) {
    return <span className={`ui-chip ${kind} ${tone}`}>{icon ? <i>{icon}</i> : null}{children}</span>;
}
