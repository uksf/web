import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

export function Sheet({ title, onBack, footer, children }: { title: string; onBack: () => void; footer?: ReactNode; children: ReactNode }) {
    return createPortal(<div className="command-org command-org-phone app-command app-command-layer">
        <div className="o6f" role="dialog" aria-modal="true" aria-label={title} onKeyDown={event => { if (event.key === 'Escape' && !event.defaultPrevented) onBack(); }}>
            <div className="o6h"><button type="button" className="ib icb lg" aria-label="Back" onClick={onBack}><i className="mi">arrow_back</i></button>{title}</div>
            <div className="o6b">{children}</div>
            {footer ? <div className="o6t">{footer}</div> : null}
        </div>
    </div>, document.body);
}
