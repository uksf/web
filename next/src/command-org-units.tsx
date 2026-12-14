import { useState, type CSSProperties } from 'react';
import { airTroop, newUnit, CommandOrgUnitEditor } from './command-org-unit-editor';

type Unit = { name: string; depth: number; count?: number; parent?: boolean };

export const units: Unit[] = [
    { name: 'UKSF', depth: 0, parent: true },
    { name: 'Sabre Squadron', depth: 1, count: 2, parent: true },
    { name: 'Strike Element', depth: 2, parent: true },
    { name: 'Air Troop', depth: 3, count: 6 },
    { name: 'Boat Troop', depth: 3, count: 7 },
    { name: 'Mobility Troop', depth: 3, count: 5 },
    { name: 'Reserves', depth: 3, count: 9 },
    { name: 'Basic Training Unit', depth: 3, count: 4 },
    { name: 'Support Element', depth: 2, parent: true },
    { name: 'SFM', depth: 3, count: 4 },
    { name: 'SFC', depth: 3, count: 3 },
    { name: 'Mortars', depth: 3, count: 3 },
    { name: 'Snipers', depth: 3, count: 2 },
    { name: 'Joint Special Forces Aviation Wing', depth: 1, count: 3, parent: true },
    { name: 'Combat Ready', depth: 2, count: 4 },
    { name: 'RAF Cranwell', depth: 2, count: 2 },
];

export const auxiliaryUnits: Unit[] = [
    { name: 'Command Staff', depth: 0, count: 3, parent: true },
    { name: 'SR1 Recruitment', depth: 1, count: 2 },
    { name: 'SR2 Public Outreach', depth: 1, count: 1 },
    { name: 'SR3 Development', depth: 1, count: 3 },
    { name: 'SR4 Training Instructor', depth: 1, count: 4 },
    { name: 'SR5 Main Op Missions', depth: 1, count: 2 },
    { name: 'SR6 Side Op Missions', depth: 1, count: 3 },
    { name: 'SR7 Personnel & Processing', depth: 1, count: 2 },
];

export function CommandOrgUnits({ initialUnit, initialTeamspeak, initialDrag = false, auxiliary = false, initialDuplicate = false }: { initialUnit?: string; initialTeamspeak?: string; initialDrag?: boolean; auxiliary?: boolean; initialDuplicate?: boolean }) {
    const [ordered, setOrdered] = useState(auxiliary ? auxiliaryUnits : units);
    const [dragged, setDragged] = useState<string | null>(initialDrag ? 'Mortars' : null);
    const [target, setTarget] = useState<string | null>(initialDrag ? 'Air Troop' : null);
    const drop = (name: string) => {
        const moved = ordered.find(unit => unit.name === dragged);
        const destination = ordered.find(unit => unit.name === name);
        if (moved && destination && moved !== destination) {
            const remaining = ordered.filter(unit => unit !== moved);
            remaining.splice(remaining.indexOf(destination) + 1, 0, { ...moved, depth: destination.depth });
            setOrdered(remaining);
        }
        setDragged(null);
        setTarget(null);
    };
    const targetIndex = ordered.findIndex(unit => unit.name === target);
    const targetParent = targetIndex < 0 ? undefined : ordered.slice(0, targetIndex).reverse().find(unit => unit.depth < ordered[targetIndex].depth)?.name;
    const [collapsed, setCollapsed] = useState<string[]>([]);
    const [selected, setSelected] = useState<string | undefined>(initialUnit);
    const visible = ordered.filter((unit, index) => {
        for (let i = index - 1, depth = unit.depth; i >= 0 && depth > 0; i--) {
            if (ordered[i].depth < depth) {
                if (collapsed.includes(ordered[i].name)) return false;
                depth = ordered[i].depth;
            }
        }
        return true;
    });
    return <div className="u7"><div className="u7tb"><span className="m6seg"><a href="/command/units" className={auxiliary ? '' : 'on'}>Combat</a><a href="/command/units/auxiliary" className={auxiliary ? 'on' : ''}>Auxiliary</a><a>Secondary</a></span><span className="f" /><a href="/command/units/add" className="gd"><i className="mi">add</i>Add unit</a></div><div className="u7split"><div className={`pn m6t u7t${dragged ? ' dr' : ''}`}>{visible.map(unit => <button type="button" key={unit.name} draggable={unit.depth > 0} onDragStart={() => setDragged(unit.name)} onDragOver={event => { event.preventDefault(); setTarget(unit.name); }} onDrop={event => { event.preventDefault(); drop(unit.name); }} onDragEnd={() => { setDragged(null); setTarget(null); }} className={`u7n${unit.parent ? ' p' : ''}${selected === unit.name ? ' on' : ''}${unit.name === dragged ? ' gone' : ''}${dragged && unit.name === targetParent ? ' tgt' : ''}`} style={{ '--d': unit.depth } as CSSProperties} onClick={() => unit.parent ? setCollapsed(collapsed.includes(unit.name) ? collapsed.filter(name => name !== unit.name) : [...collapsed, unit.name]) : setSelected(unit.name)}>{unit.depth === 0 ? <span className="lf" style={{ width: 13 }} /> : <i className="mi dg">drag_indicator</i>}{unit.parent ? <i className="mi">{collapsed.includes(unit.name) ? 'chevron_right' : 'expand_more'}</i> : <span className="lf" />}<span>{unit.name}</span><small>{unit.count}</small>{dragged && target === unit.name && dragged !== unit.name ? <><span className="u7line" style={{ '--d': unit.depth } as CSSProperties} /><span className="u7drag"><i className="mi">drag_indicator</i>{dragged}</span><span className="u7tip">Move into <b>{targetParent}</b>{`, after ${unit.name}`}</span></> : null}</button>)}</div>{selected === 'Air Troop' || selected === '__new__' ? <CommandOrgUnitEditor key={selected} existingNames={ordered.map(unit => unit.name)} initialDuplicate={initialDuplicate} initialTeamspeak={initialTeamspeak} fixture={selected === '__new__' ? newUnit : airTroop} creating={selected === '__new__'} onSubmit={() => setSelected(undefined)} onCancel={() => setSelected(undefined)} /> : <div className="pn u7p"><div className="u7hint"><i className="mi">account_tree</i><b>{selected ? selected : 'Select a unit to edit it'}</b><span>Admins drag a unit by its handle to move it</span></div></div>}</div></div>;
}
