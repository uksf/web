import type { ReactNode } from 'react';

export function LoadingState({ label = 'Loading' }: { label?: string }) {
    return (
        <section className="ui-state" aria-busy="true" aria-live="polite">
            <i className="ui-spin" aria-hidden="true" />
            <b>{label}</b>
        </section>
    );
}

export function LoadFailed({ title, detail, actions }: { title: string; detail: string; actions?: ReactNode }) {
    return (
        <section className="ui-state failed">
            <i>cloud_off</i>
            <b>{title}</b>
            <span>{detail}</span>
            {actions ? <div className="ui-state-actions">{actions}</div> : null}
        </section>
    );
}

export function NotFound({ title, detail, action }: { title: string; detail: string; action?: ReactNode }) {
    return (
        <section className="ui-state missing">
            <i>search_off</i>
            <b>{title}</b>
            <span>{detail}</span>
            {action}
        </section>
    );
}
