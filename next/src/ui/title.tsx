import type { ReactNode } from 'react';

export function PageTitle({ kicker, title, toolbar }: { kicker?: string; title: string; toolbar?: ReactNode }) {
    return (
        <div className="ui-title">
            {kicker ? <div className="k">{kicker}</div> : null}
            <h1>{title}</h1>
            {toolbar ? <div className="ui-toolbar">{toolbar}</div> : null}
        </div>
    );
}
