import { useState } from 'react';
import type { ServerMod } from './servers-model';
import { toggleKeys } from './servers-list';

export type ModLoad = 'all' | 'server' | 'none';

export function Segments<T extends string | number>({ label, options, value, names, disabled = false, onChange }: { label: string; options: readonly T[]; value: T; names?: readonly string[]; disabled?: boolean; onChange: (value: T) => void }) {
    return <span className="seg3" role="radiogroup" aria-label={label} aria-disabled={disabled}>{options.map((option, index) => {
        const choose = () => { if (!disabled) onChange(option); };
        return <span className={option === value ? 'on' : ''} role="radio" aria-checked={option === value} aria-disabled={disabled} tabIndex={option === value ? 0 : -1} key={String(option)} onClick={choose} onKeyDown={toggleKeys(choose)}>{names?.[index] ?? option}</span>;
    })}</span>;
}

export function Secret({ id, label, value, disabled, onChange }: { id: string; label: string; value: string; disabled: boolean; onChange: (value: string) => void }) {
    const [shown, setShown] = useState(false);
    return <div className="sin"><input id={id} type={shown ? 'text' : 'password'} aria-label={label} value={value} disabled={disabled} onChange={event => onChange(event.target.value)} /><i className="mi" role="button" tabIndex={0} aria-label={shown ? `Hide ${label}` : `Show ${label}`} onClick={() => setShown(!shown)} onKeyDown={toggleKeys(() => setShown(!shown))}>{shown ? 'visibility_off' : 'visibility'}</i></div>;
}

function ModCheck({ mod, load, target, blocked, onChange }: { mod: ServerMod; load: ModLoad; target: ModLoad; blocked: boolean; onChange: (load: ModLoad) => void }) {
    const on = load === target;
    const disabled = !on && (load !== 'none' || blocked);
    const toggle = () => { if (!disabled) onChange(on ? 'none' : target); };
    return <span><i className={on ? 'cb on' : disabled ? 'cb dis' : 'cb'} role="checkbox" aria-checked={on} aria-disabled={disabled} aria-label={`${mod.name} ${target === 'all' ? 'loaded by all' : 'server only'}`} tabIndex={disabled ? -1 : 0} onClick={toggle} onKeyDown={toggleKeys(toggle)} title={mod.path} /></span>;
}

export function ModsTable({ mods, loads, onChange }: { mods: ServerMod[]; loads: Record<string, ModLoad>; onChange: (path: string, load: ModLoad) => void }) {
    const [filter, setFilter] = useState('');
    const needle = filter.trim().toLowerCase();
    const rows = mods.filter(mod => mod.name.toLowerCase().includes(needle));
    const duplicate = (mod: ServerMod) => mods.some(other => other.path !== mod.path && other.name === mod.name && (loads[other.path] ?? 'none') !== 'none');
    return <><div className="mq"><i className="mi">search</i><input value={filter} placeholder="Filter mods" aria-label="Filter mods" onChange={event => setFilter(event.target.value)} /></div><div className="mods"><div className="mh"><span>Mod</span><span title="Every client loads it">All</span><span title="Only the server loads it">Server</span></div>{rows.map(mod => {
        const load = loads[mod.path] ?? 'none';
        const blocked = duplicate(mod);
        return <div key={mod.path}><span title={mod.path}>{mod.name}</span><ModCheck mod={mod} load={load} target="all" blocked={blocked} onChange={next => onChange(mod.path, next)} /><ModCheck mod={mod} load={load} target="server" blocked={blocked} onChange={next => onChange(mod.path, next)} /></div>;
    })}</div></>;
}

export function modSummary(loads: Record<string, ModLoad>) {
    const all = Object.values(loads).filter(load => load === 'all').length;
    const server = Object.values(loads).filter(load => load === 'server').length;
    return all || server ? `${all} loaded by all, ${server} server only` : 'None selected';
}
