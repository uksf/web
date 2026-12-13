import { useLayoutEffect, useRef } from 'react';

export function Tabs({ tabs, active, label = 'Sections' }: { tabs: string[]; active: string; label?: string }) {
    const row = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        const current = row.current?.querySelector<HTMLElement>('[aria-selected="true"]');
        current?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    }, [active, tabs]);
    return (
        <div className="ui-tabs" ref={row} role="tablist" aria-label={label}>
            {tabs.map(tab => (
                <button type="button" role="tab" aria-selected={tab === active} className={tab === active ? 'on' : ''} key={tab}>{tab}</button>
            ))}
        </div>
    );
}
