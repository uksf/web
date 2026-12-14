import { useState, type CSSProperties } from 'react';
import { allMods, environments, headlessCounts, modSummary, type ModLoad, type ServerDraft } from './ops-servers-edit-fixture';
import { ServerControl, StatePill, toggleKeys } from './ops-servers-list';

const segRow = { height: 36, display: 'flex', alignItems: 'center' } as CSSProperties;
const envRow = { display: 'flex', alignItems: 'center', gap: 12 } as CSSProperties;
type TextKey = 'name' | 'displayName' | 'port' | 'apiPort' | 'profile';

export function Segments<T extends string | number>({ label, options, value, onChange }: { label: string; options: T[]; value: T; onChange: (value: T) => void }) {
    return <span className="seg3" role="radiogroup" aria-label={label}>{options.map(option => <span className={option === value ? 'on' : ''} role="radio" aria-checked={option === value} tabIndex={option === value ? 0 : -1} key={option} onClick={() => onChange(option)} onKeyDown={toggleKeys(() => onChange(option))}>{option}</span>)}</span>;
}

function Secret({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
    const [shown, setShown] = useState(false);
    return <div className="sin"><input type={shown ? 'text' : 'password'} aria-label={label} value={value} onChange={event => onChange(event.target.value)} /><i className="mi" role="button" tabIndex={0} aria-label={shown ? `Hide ${label}` : `Show ${label}`} onClick={() => setShown(!shown)} onKeyDown={toggleKeys(() => setShown(!shown))}>{shown ? 'visibility_off' : 'visibility'}</i></div>;
}

function ModCheck({ mod, load, target, onChange }: { mod: string; load: ModLoad; target: ModLoad; onChange: (load: ModLoad) => void }) {
    const on = load === target;
    const disabled = load !== 'none' && !on;
    const toggle = () => { if (!disabled) onChange(on ? 'none' : target); };
    return <span><i className={on ? 'cb on' : disabled ? 'cb dis' : 'cb'} role="checkbox" aria-checked={on} aria-disabled={disabled} aria-label={`${mod} ${target === 'all' ? 'loaded by all' : 'server only'}`} tabIndex={disabled ? -1 : 0} onClick={toggle} onKeyDown={toggleKeys(toggle)} /></span>;
}

function ModsTable({ mods, bar, onChange }: { mods: Record<string, ModLoad>; bar: boolean; onChange: (mod: string, load: ModLoad) => void }) {
    const [filter, setFilter] = useState('');
    const rows = allMods.filter(mod => mod.toLowerCase().includes(filter.trim().toLowerCase()));
    return <><div className="mq"><i className="mi">search</i><input value={filter} placeholder="Filter mods" aria-label="Filter mods" onChange={event => setFilter(event.target.value)} /></div>{bar ? <span className="mbar" style={{ top: 46 }} /> : null}<div className="mods"><div className="mh"><span>Mod</span><span title="Every client loads it">All</span><span title="Only the server loads it">Server</span></div>{rows.map(mod => <div key={mod}><span>{mod}</span><ModCheck mod={mod} load={mods[mod] ?? 'none'} target="all" onChange={load => onChange(mod, load)} /><ModCheck mod={mod} load={mods[mod] ?? 'none'} target="server" onChange={load => onChange(mod, load)} /></div>)}</div></>;
}

export function useServerForm(draft: ServerDraft, isNew: boolean, onSave: (draft: ServerDraft) => void, onCancel: () => void, bar = true) {
    const [form, setForm] = useState(draft);
    const set = <K extends keyof ServerDraft>(key: K, value: ServerDraft[K]) => setForm({ ...form, [key]: value });
    const valid = !!form.name.trim() && !!form.port.trim() && !!form.apiPort.trim();
    const field = (label: string, key: TextKey, wide = '') => <div className={`sfx ${wide}`}><label htmlFor={`ops-server-${key}`}>{label}</label><input className="sin" id={`ops-server-${key}`} value={form[key]} onChange={event => set(key, event.target.value)} /></div>;
    const settings = <div className="sfg">
        {field('Name', 'name')}{field('Display name in the server browser', 'displayName', 'w2')}{field('Port', 'port')}{field('API port', 'apiPort')}
        <div className="sfx "><label>Headless clients</label><div style={segRow}><Segments label="Headless clients" options={headlessCounts} value={form.headless} onChange={value => set('headless', value)} /></div></div>
        {field('Profile name', 'profile')}
        <div className="sfx "><label>Server password</label><Secret label="Server password" value={form.serverPassword} onChange={value => set('serverPassword', value)} /></div>
        <div className="sfx "><label>Admin password</label><Secret label="Admin password" value={form.adminPassword} onChange={value => set('adminPassword', value)} /></div>
        <div className="sfx w3"><label>Environment</label><span style={envRow}><Segments label="Environment" options={environments} value={form.environment} onChange={value => setForm({ ...form, environment: value, mods: value === form.environment ? form.mods : {} })} /><small>Changing the environment resets the mods</small></span></div>
        <div className="sfx w3"><label>Run alone</label><span className="swr"><ServerControl label="Run alone" on={form.runAlone} onToggle={() => set('runAlone', !form.runAlone)} /><small>During Main Ops, no other server runs while this one runs</small></span></div>
    </div>;
    const modsHead = <div className="mh2"><h4>Mods</h4><small>{modSummary(form.mods)}</small></div>;
    const modsTable = <ModsTable mods={form.mods} bar={bar} onChange={(mod, load) => set('mods', { ...form.mods, [mod]: load })} />;
    const save = <button type="button" className={valid ? 'b1' : 'b1 off'} disabled={!valid} onClick={() => onSave(form)}>{isNew ? 'Add server' : 'Save'}</button>;
    const cancel = <button type="button" className="b2" onClick={onCancel}>Cancel</button>;
    return { settings, modsHead, modsTable, save, cancel };
}

export type EditorProps = { draft: ServerDraft; isNew: boolean; onCancel: () => void; onSave: (draft: ServerDraft) => void; onDelete: () => void };

export function ServerEditor({ draft, isNew, onCancel, onSave, onDelete }: EditorProps) {
    const { settings, modsHead, modsTable, save, cancel } = useServerForm(draft, isNew, onSave, onCancel);
    const head = isNew
        ? <div className="hd"><b>New server</b><span className="f" />{cancel}{save}</div>
        : <div className="hd"><b>{draft.name}</b><StatePill state="Offline" /><span className="f" /><button type="button" className="b2 warn" onClick={onDelete}><i className="mi">delete</i>Delete server</button>{cancel}{save}</div>;
    return <div className="pn sdt fill" role="form" aria-label={isNew ? 'New server' : `Edit ${draft.name}`}>{head}<div className="sedit">
        <div><div className="mh2 one"><h4>Settings</h4></div>{settings}</div>
        <div>{modsHead}<div className="mbox">{modsTable}</div></div>
    </div></div>;
}
