import { useState, type CSSProperties, type DragEvent } from 'react';
import { dropMove, stepMove, unitCount, visibleUnits, type FlatUnit, type UnitMove } from './unit-tree';

type TreeProps = { units: FlatUnit[]; selected: string | null; canDrag: boolean; phone: boolean; onSelect: (unit: FlatUnit) => void; onMove: (move: UnitMove) => void };

const depth = (value: number) => ({ '--d': value }) as CSSProperties;

export function UnitTreeView({ units, selected, canDrag, phone, onSelect, onMove }: TreeProps) {
    const [collapsed, setCollapsed] = useState<string[]>([]);
    const [dragged, setDragged] = useState<FlatUnit | null>(null);
    const [target, setTarget] = useState<FlatUnit | null>(null);
    const move = dragged && target ? dropMove(dragged, target) : null;
    const reset = () => { setDragged(null); setTarget(null); };
    const toggle = (id: string) => setCollapsed(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
    const drop = (event: DragEvent) => { event.preventDefault(); if (move) onMove(move); reset(); };
    return <div className={`pn m6t u7t${dragged ? ' dr' : ''}`} data-testid="unit-tree">{visibleUnits(units, collapsed).map(unit => {
        const { node } = unit;
        const parent = node.children.length > 0;
        const open = !collapsed.includes(node.id);
        const count = unitCount(node);
        const showDrop = move && target?.node.id === node.id;
        const classes = `u7n${parent ? ' p' : ''}${selected === node.id ? ' on' : ''}${dragged?.node.id === node.id ? ' gone' : ''}${move && move.parentId === node.id ? ' tgt' : ''}`;
        return <div key={node.id} className={classes} style={depth(unit.depth)} data-testid="unit-row"
            onDragOver={event => { if (!dragged) return; event.preventDefault(); setTarget(unit); }} onDrop={drop}>
            {canDrag && unit.parent ? <button type="button" className="hdl" draggable aria-label={`Move ${node.name}`} title="Drag to move, or use the arrow keys"
                onDragStart={event => { event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', node.id); setDragged(unit); }} onDragEnd={reset}
                onKeyDown={event => {
                    const step = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
                    const next = step ? stepMove(unit, step) : null;
                    if (!step) return;
                    event.preventDefault();
                    if (next) onMove(next);
                }}><i className="mi dg">drag_indicator</i></button> : <span className="lf" style={{ width: 13 }} />}
            {parent ? <button type="button" className="tg" aria-label={`${open ? 'Collapse' : 'Expand'} ${node.name}`} aria-expanded={open} onClick={() => toggle(node.id)}><i className="mi">{open ? 'expand_more' : 'chevron_right'}</i></button> : <span className="lf" />}
            <button type="button" className="nb" aria-current={selected === node.id ? 'true' : undefined} onClick={() => onSelect(unit)}><span>{node.name}</span>{phone ? <i className="mi ch" aria-hidden="true">chevron_right</i> : null}</button>{count ? <small aria-label={`${count} members`}>{count}</small> : null}
            {showDrop && dragged ? <><span className="u7line" style={depth(unit.depth)} /><span className="u7drag"><i className="mi">drag_indicator</i>{dragged.node.name}</span><span className="u7tip">Move into <b>{move.parentName}</b>{move.after ? `, after ${move.after}` : ', first'}</span></> : null}
        </div>;
    })}</div>;
}
