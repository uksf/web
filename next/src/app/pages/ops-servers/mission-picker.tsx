import { BusyButton } from '../../../ui/busy-button';
import { useState, type KeyboardEvent } from 'react';
import { missionLabel, type Mission } from './servers-model';

const listId = 'ops-mission-list';
const latestCount = 6;

const played = (mission: Mission) => new Date(mission.lastModified).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

function Option({ mission, index, active, onChoose }: { mission: Mission; index: number; active: boolean; onChoose: () => void }) {
    return <div className={active ? 'o on' : 'o'} role="option" id={`${listId}-${index}`} aria-selected={active} title={mission.path}
        onMouseDown={event => { event.preventDefault(); onChoose(); }}>
        <b>{mission.name}</b><span className="f" /><small>{`${mission.map} · ${played(mission)}`}</small></div>;
}

export function MissionPicker({ missions, value, disabled, pending, launching, onChange, onLaunch }: {
    missions: Mission[]; value: Mission | null; disabled: boolean; pending: boolean; launching: boolean; onChange: (mission: Mission) => void; onLaunch: () => void
}) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [active, setActive] = useState(0);
    const needle = query.trim().toLowerCase();
    const latest = [...missions].sort((a, b) => Date.parse(b.lastModified) - Date.parse(a.lastModified));
    const shown = needle ? latest.filter(mission => mission.name.toLowerCase().includes(needle) || mission.map.toLowerCase().includes(needle) || mission.path.toLowerCase().includes(needle)) : latest.slice(0, latestCount);
    const choose = (mission: Mission) => { onChange(mission); setOpen(false); setQuery(''); };
    const keys = (event: KeyboardEvent) => {
        const moves: Record<string, number> = { ArrowDown: Math.min(shown.length - 1, active + 1), ArrowUp: Math.max(0, active - 1) };
        if (event.key in moves) { event.preventDefault(); setActive(moves[event.key]); }
        else if (event.key === 'Enter' && shown[active]) { event.preventDefault(); choose(shown[active]); }
        else if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setOpen(false); setQuery(''); }
    };
    const blocked = disabled || pending || open || !value;
    const launch = <BusyButton busy={pending} spin={launching} type="button" className={blocked && !launching ? 'b1 off' : 'b1'} disabled={blocked} onClick={onLaunch}>
        <i className="mi">play_arrow</i>
        Launch</BusyButton>;
    if (!open) return <div className="launch-row">
        <button type="button" className="pick" role="combobox" aria-label="Mission" aria-expanded={false} aria-controls={listId} disabled={disabled || pending}
        onClick={() => { setActive(0); setOpen(true); }}>
        <span className={value ? 'val' : undefined}>{value ? missionLabel(value) : 'Select mission'}</span><i className="mi">arrow_drop_down</i></button>
        {launch}</div>;
    const header = needle ? `${shown.length} matching` : 'Latest missions';
    return <><div className="launch-row"><div className="pick">
        <input className="val" role="combobox" aria-label="Mission" aria-expanded aria-controls={listId}
        aria-activedescendant={shown[active] ? `${listId}-${active}` : undefined} autoFocus placeholder="Type to filter" value={query}
        onChange={event => { setQuery(event.target.value); setActive(0); }} onKeyDown={keys}
        onBlur={() => { setOpen(false); setQuery(''); }} />
        <i className="mi">arrow_drop_up</i></div>{launch}</div>
        <div className="dd" role="listbox" id={listId} aria-label="Missions"><div className="gh" role="presentation">{header}</div>
            {shown.map((mission, index) => <Option mission={mission} index={index} active={index === active} onChoose={() => choose(mission)} key={mission.path} />)}
            {needle ? null : <div className="more">{`Type to filter all ${missions.length} missions by name or map`}</div>}</div></>;
}
