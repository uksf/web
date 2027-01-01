import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useInSkeleton } from '../../skeleton';
import { returnFocus } from './return-focus';

export function Sheet({ title, onBack, footer, children }: { title: string; onBack: () => void; footer?: ReactNode; children: ReactNode }) {
    const sample = useInSkeleton();
    const sheet = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const previous = document.activeElement;
        if (!sheet.current) return;
        if (!sheet.current.contains(previous)) sheet.current.focus();
        return () => returnFocus(previous);
    }, []);
    if (sample) return null;
    return createPortal(<div className="command-org command-org-phone app-command app-command-layer">
        <div className="o6f" ref={sheet} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} onKeyDown={event => { if (event.key === 'Escape' && !event.defaultPrevented) onBack(); }}>
            <div className="o6h"><button type="button" className="ib icb lg" aria-label="Back" onClick={onBack}><i className="mi">arrow_back</i></button>{title}</div>
            <div className="o6b">{children}</div>
            {footer ? <div className="o6t">{footer}</div> : null}
        </div>
    </div>, document.body);
}
