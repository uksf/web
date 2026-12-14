import type { ReactNode } from 'react';

export function Sheet({ title, onBack, footer, children }: { title: string; onBack: () => void; footer: ReactNode; children: ReactNode }) {
    return <div className="o6f" role="dialog" aria-modal="true" aria-label={title} onKeyDown={event => { if (event.key === 'Escape') onBack(); }}>
        <div className="o6h"><button type="button" className="ib" aria-label="Back" onClick={onBack}><i className="mi">arrow_back</i></button>{title}</div>
        <div className="o6b">{children}</div>
        <div className="o6t">{footer}</div>
    </div>;
}
