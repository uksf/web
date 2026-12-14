import { useState, type CSSProperties } from 'react';
import { auxiliaryUnits, units } from './command-org-units';

export function CommandOrgPhoneUnits() {
    const [section, setSection] = useState('Combat');
    const [collapsed, setCollapsed] = useState<string[]>([]);
    const list = section === 'Auxiliary' ? auxiliaryUnits : section === 'Combat' ? units : [];
    let hiddenDepth = Infinity;
    return <div className="u7m"><div style={{ display: 'flex' }}><span className="m6seg">{['Combat', 'Auxiliary', 'Secondary'].map(option => <button type="button" key={option} className={section === option ? 'on' : ''} onClick={() => setSection(option)}>{option}</button>)}</span></div><div className="pn m6t u7t">{list.map(unit => {
        if (unit.depth <= hiddenDepth) hiddenDepth = Infinity;
        if (hiddenDepth !== Infinity) return null;
        const isCollapsed = collapsed.includes(unit.name);
        if (unit.parent && isCollapsed) hiddenDepth = unit.depth;
        const children = <>{unit.depth === 0 ? <span className="lf" style={{ width: 13 }} /> : <i className="mi dg">drag_indicator</i>}{unit.parent ? <i className="mi">{isCollapsed ? 'chevron_right' : 'expand_more'}</i> : <span className="lf" />}<span>{unit.name}</span>{unit.name === 'Air Troop' ? <i className="mi ch">chevron_right</i> : null}<small>{unit.count}</small></>;
        const style = { '--d': unit.depth } as CSSProperties;
        return unit.name === 'Air Troop' ? <a key={unit.name} className="u7n" style={style} href="/command/phone/units/air-troop">{children}</a> : <button type="button" key={unit.name} className={`u7n${unit.parent ? ' p' : ''}`} style={style} onClick={() => unit.parent && setCollapsed(isCollapsed ? collapsed.filter(name => name !== unit.name) : [...collapsed, unit.name])}>{children}</button>;
    })}</div><a className="gd" href="/command/phone/units/add" style={{ justifyContent: 'center' }}><i className="mi">add</i>Add unit</a></div>;
}
