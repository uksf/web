import { useState, type KeyboardEvent } from 'react';
import { missionCatalog, missionCount, type MissionChoice } from './ops-servers-fixture';

const label = (mission: MissionChoice) => `${mission.map}, ${mission.name}`;
const listId = 'ops-mission-list';

function Option({ mission, active, onChoose }: { mission: MissionChoice; active: boolean; onChoose: () => void }) {
    return <div className={active ? 'o on' : 'o'} role="option" id={`${listId}-${mission.name}`} aria-selected={active} onMouseDown={event => { event.preventDefault(); onChoose(); }}><b>{mission.name}</b><span className="f" />{mission.campaign ? <span className="cp">{mission.campaign}</span> : <small>{`${mission.map} · ${mission.played}`}</small>}</div>;
}

export function MissionPicker({ value, disabled, startOpen = false, onLaunch }: { value: string; disabled: boolean; startOpen?: boolean; onLaunch: (mission: string) => void }) {
    const [mission, setMission] = useState(value);
    const [open, setOpen] = useState(startOpen);
    const [userOpened, setUserOpened] = useState(false);
    const [query, setQuery] = useState('');
    const [active, setActive] = useState(0);
    const needle = query.trim().toLowerCase();
    const shown = missionCatalog.filter(choice => !needle || choice.name.toLowerCase().includes(needle) || choice.map.toLowerCase().includes(needle));
    const groups = needle ? [{ title: `${shown.length} matching`, rows: shown }] : [{ title: 'Next campaign mission', rows: shown.filter(choice => choice.campaign) }, { title: 'Played recently', rows: shown.filter(choice => !choice.campaign) }];
    const ordered = groups.flatMap(group => group.rows);
    const choose = (choice: MissionChoice) => { setMission(label(choice)); setOpen(false); setQuery(''); };
    const keys = (event: KeyboardEvent) => {
        const moves: Record<string, number> = { ArrowDown: Math.min(ordered.length - 1, active + 1), ArrowUp: Math.max(0, active - 1) };
        if (event.key in moves) { event.preventDefault(); setActive(moves[event.key]); }
        else if (event.key === 'Enter' && ordered[active]) { event.preventDefault(); choose(ordered[active]); }
        else if (event.key === 'Escape') { event.preventDefault(); setOpen(false); setQuery(''); }
    };
    const launch = <button type="button" className={disabled || open ? 'b1 off' : 'b1'} disabled={disabled || open} onClick={() => onLaunch(mission)}><i className="mi">play_arrow</i>Launch</button>;
    if (!open) return <div className="launch-row"><button type="button" className="pick" role="combobox" aria-label="Mission" aria-expanded={false} aria-controls={listId} disabled={disabled} onClick={() => { setActive(0); setUserOpened(true); setOpen(true); }}><span className="val">{mission}</span><i className="mi">arrow_drop_down</i></button>{launch}</div>;
    return <><div className="launch-row"><div className="pick"><input className="val" role="combobox" aria-label="Mission" aria-expanded aria-controls={listId} aria-activedescendant={ordered[active] ? `${listId}-${ordered[active].name}` : undefined} autoFocus={userOpened} placeholder="Type to filter" value={query} onChange={event => { setQuery(event.target.value); setActive(0); }} onKeyDown={keys} onBlur={() => { setOpen(false); setQuery(''); }} /><i className="mi">arrow_drop_up</i></div>{launch}</div>
        <div className="dd" role="listbox" id={listId} aria-label="Missions">{groups.flatMap(group => group.rows.length ? [<div className="gh" role="presentation" key={group.title}>{group.title}</div>, ...group.rows.map(choice => <Option mission={choice} active={ordered[active] === choice} onChoose={() => choose(choice)} key={choice.name} />)] : [])}{needle ? null : <div className="more">Type to filter all {missionCount} missions by name or map</div>}</div></>;
}
