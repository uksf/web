import type { ReactNode } from 'react';

export function ListDetail({ items, selected, empty, onAdd = 'Add' }: { items: string[]; selected?: string; empty: ReactNode; onAdd?: string }) {
    return (
        <div className="ui-split">
            <div className="ui-list">
                <button type="button" className="add">{onAdd}</button>
                {items.map(item => <button type="button" className={item === selected ? 'on' : ''} key={item}>{item}</button>)}
            </div>
            <div className="ui-detail">{selected ? <b>{selected}</b> : empty}</div>
        </div>
    );
}
