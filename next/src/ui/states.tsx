import type { ReactNode } from 'react';

export function LoadingState({ label = 'Loading', compact = false }: { label?: string; compact?: boolean }) {
    if (compact) return <section className="pn" aria-busy="true" aria-live="polite"><div className="state-spin" role="status" aria-label={label} /></section>;
    return (
        <section className="ui-state" aria-busy="true" aria-live="polite">
            <i className="ui-spin" aria-hidden="true" />
            <b>{label}</b>
        </section>
    );
}

export type StateClasses = { root: string; icon: string; actions: string };

export function LoadFailed({ title, detail, actions, classes }: { title: string; detail: string; actions?: ReactNode; classes?: StateClasses }) {
    if (classes) return <div className={classes.root} role="alert"><i className={classes.icon}>cloud_off</i><b>{title}</b><span>{detail}</span>{actions ? <div className={classes.actions}>{actions}</div> : null}</div>;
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
