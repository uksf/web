import type { ReactNode } from 'react';

export function Dialog({ title, children, actions, open = true }: { title: string; children: ReactNode; actions?: ReactNode; open?: boolean }) {
    if (!open) return null;
    return (
        <div className="ui-scrim" role="presentation">
            <div className="ui-dialog" role="dialog" aria-modal="true" aria-labelledby="ui-dialog-title">
                <h2 id="ui-dialog-title">{title}</h2>
                <div className="ui-dialog-body">{children}</div>
                {actions ? <div className="ui-dialog-actions">{actions}</div> : null}
            </div>
        </div>
    );
}
