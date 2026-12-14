import type { CSSProperties, ReactNode } from 'react';

export type ValidationWarning = { title: ReactNode; detail: ReactNode };

export function ValidationReport({ file, warnings, colour = '#e8b540', onDismiss }: { file: string; warnings: ValidationWarning[]; colour?: string; onDismiss?: () => void }) {
    return <div className="bn" style={{ '--c': colour } as CSSProperties}>
        <div className="bh">
            <i className="mi">warning</i>
            <span><b>{`Uploaded ${file}`}</b>{` with ${warnings.length} warnings`}</span>
            <span className="f" />
            <a className="ib3" onClick={onDismiss}><i className="mi">close</i></a>
        </div>
        <div className="wl">{warnings.map((warning, index) => <div key={index}><b>{warning.title}</b><span>{warning.detail}</span></div>)}</div>
    </div>;
}
