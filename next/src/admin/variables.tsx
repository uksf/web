import { useId, useState } from 'react';
import { Select } from '../ui/select';
import { variableGroups, variables } from './fixture';
import type { Layout } from './frame';
import '../ui/admin-variables.css';

function Field({ label, initial, error }: { label: string; initial: string; error?: string }) {
    const [value, setValue] = useState(initial);
    const id = useId();
    return <div className="cf"><label htmlFor={id}>{label}</label><div className={error ? 'inp2 er' : 'inp2'}><input id={id} className={value ? 'val' : 'ph'} placeholder={label} value={value} onChange={event => setValue(event.target.value)} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} /></div>{error ? <span className="er3" id={`${id}-error`}>{error}</span> : null}</div>;
}

export function VariablesPage({ layout, keyTaken }: { layout: Layout; keyTaken?: boolean }) {
    const [group, setGroup] = useState<typeof variableGroups[number]>('DISCORD');
    const [find, setFind] = useState('');
    const rows = variables.filter(([key]) => key.startsWith(`${group}_`));
    return <><div className="vfind"><div className="inp2"><i className="mi">search</i><input className={find ? 'val' : 'ph'} placeholder="Find a key or value" aria-label="Find a key or value" value={find} onChange={event => setFind(event.target.value)} /></div></div>
        <form className="vf vs" onSubmit={event => event.preventDefault()}><Field label="Key" initial={keyTaken ? 'DISCORD_BOT_ACCOUNT_ID' : ''} error={keyTaken ? 'That key is already in use' : undefined} /><Field label="Item" initial={keyTaken ? '7344810665' : ''} /><button type="submit" className="gb dis" aria-disabled="true">Add variable</button></form>
        <div className="v2">{layout === 'desk'
            ? <div className="pn gl" style={{ padding: '6px 0' }}>{variableGroups.map(name => <button type="button" className={name === group ? 'on' : ''} aria-pressed={name === group} key={name} onClick={() => setGroup(name)}>{name}</button>)}</div>
            : <div className="pk8"><Select className="sel" value={group} options={variableGroups} onChange={setGroup} label="Group"><span className="lb">Group</span><b>{group}</b><span className="f" /><small>{`${rows.length} variables`}</small><i className="mi">expand_more</i></Select></div>}
            <div className="pn lt"><div className="vg">{group}</div>{rows.map(([key, value]) => <div className="vr v3" key={key}><span className="mono">{key}</span><span className="v">{value}</span><span className="rwas"><button type="button" className="rwa">Edit</button><button type="button" className="rwa del">Delete</button></span></div>)}</div></div></>;
}
