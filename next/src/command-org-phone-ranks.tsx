import { useState } from 'react';
import { ranks } from './command-org-ranks-fixture';

export function CommandOrgPhoneRanks() {
    const [items, setItems] = useState(ranks);
    const [dragged, setDragged] = useState<string>();
    const row = (item: typeof ranks[number]) => <><i className="mi dg">drag_indicator</i><span><b>{item[0]}</b><span className="ab">{item[1]}{item[4] ? ` · ${item[4]} ${item[4] === 1 ? 'member' : 'members'}` : ''}</span></span><i className="mi">chevron_right</i></>;
    return <div className="r7"><a className="gd" href="/command/phone/ranks/add"><i className="mi">add</i>Add rank</a><div className="pn r7l">{items.map(item => item[0] === 'Corporal' ? <a key={item[0]} className="r7r" href="/command/phone/ranks/corporal">{row(item)}</a> : <div key={item[0]} className="r7r" draggable onDragStart={() => setDragged(item[0])} onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); const moving = items.find(rank => rank[0] === dragged); if (moving) { const next = items.filter(rank => rank !== moving); next.splice(next.indexOf(item), 0, moving); setItems(next); } setDragged(undefined); }}>{row(item)}</div>)}</div></div>;
}
