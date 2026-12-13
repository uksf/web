import { useLayoutEffect, useRef } from 'react';

export function Tabs({ tabs, active, label = 'Sections' }: { tabs: string[]; active: string; label?: string }) {
    const row = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        const scroller = row.current;
        if (!scroller) return;
        const align = () => {
            const current = scroller.querySelector<HTMLElement>('[aria-selected="true"]');
            if (!current) return;
            const box = scroller.getBoundingClientRect();
            const tab = current.getBoundingClientRect();
            if (tab.left < box.left) scroller.scrollLeft -= box.left - tab.left;
            else if (tab.right > box.right) scroller.scrollLeft += tab.right - box.right;
        };
        align();
        void document.fonts.ready.then(align);
    }, [active, tabs]);
    return (
        <div className="ui-tabs" ref={row} role="tablist" aria-label={label}>
            {tabs.map(tab => (
                <button type="button" role="tab" aria-selected={tab === active} className={tab === active ? 'on' : ''} key={tab}>{tab}</button>
            ))}
        </div>
    );
}
