import { BusyButton } from '../../../ui/busy-button';
import type { FormEvent, ReactNode } from 'react';
import { Select } from '../../../ui/select';
import { Sheet } from './sheet';
import { emptyParent, type Unit } from './types';
import { branches, parentOptions, useUnitDraft, type TextField, type UnitDraft } from './unit-form';

type EditorProps = { initial: UnitDraft; units: Unit[]; editing?: Unit; path: string[]; pending: boolean; saving: boolean; phone: boolean; onSubmit: (draft: UnitDraft) => void; onCancel: () => void; onDelete: () => void };

const labels: Record<TextField, string> = { name: 'Unit name', shortname: 'Short name', callsign: 'Callsign', icon: 'Unit icon', teamspeakGroup: 'TeamSpeak group ID', discordRoleId: 'Discord role ID' };

export function UnitEditor({ initial, units, editing, path, pending, saving, phone, onSubmit, onCancel, onDelete }: EditorProps) {
    const { draft, error, valid, setText, setBranch, setParent, togglePrefer } = useUnitDraft(initial, units, editing);
    const creating = !editing;
    const root = editing?.parent === emptyParent;
    const parents = parentOptions(units, draft.branch, editing);
    const deleteReason = root ? 'Branch roots cannot be deleted' : units.some(unit => unit.parent === editing?.id) ? 'Move child units before deleting this unit' : '';
    const field = (key: TextField) => {
        const message = error(key);
        const placeholder = creating ? key === 'name' || key === 'shortname' ? 'Required' : 'Optional' : key === 'icon' ? 'Optional' : undefined;
        return <div className="cf"><label htmlFor={`unit-${key}`}>{labels[key]}</label><div className={`inp2${message ? ' er' : ''}`}><input id={`unit-${key}`} className={placeholder && !draft[key] ? 'ph' : 'val'} value={draft[key]} placeholder={placeholder} aria-invalid={message ? true : undefined} onChange={event => setText(key, event.target.value)} /></div>{message ? <span className="u7e" role="alert">{message}</span> : null}</div>;
    };
    const choice = (label: string, id: string, value: string, options: { value: string; label: string }[], onChange: (value: string) => void) =>
        <div className="cf"><label htmlFor={id}>{label}</label><div className="inp2"><Select id={id} value={value} options={options} onChange={onChange} className="val" /><span className="f" /><i className="mi">arrow_drop_down</i></div></div>;
    const branchName = branches.find(branch => branch.value === String(draft.branch))?.label;
    const prefer = <label className="pref"><button type="button" className="bx" role="checkbox" aria-label="Prefer displaying the short name" aria-checked={draft.preferShortname} onClick={togglePrefer} />Prefer displaying the short name</label>;
    const header = <div className="u7h"><div>{creating ? <><b>New unit</b> <small>{branchName}</small></> : <><div className="ttl"><b>{editing.name}</b>{editing.callsign ? <span className="cs">{editing.callsign}</span> : null}</div>{path.length ? <small>{path.join(' › ')}</small> : null}</>}</div><span className="f" /></div>;
    const body: ReactNode = <>
        {header}
        <div><div className="u7g">{field('name')}{field('shortname')}{prefer}</div></div>
        <div><div className="u7g">{root ? <><div className="cf"><label>Branch</label><span>{branchName}</span></div><div className="cf"><label>Parent unit</label><span>None</span></div></> : <>{choice('Branch', 'unit-branch', String(draft.branch), branches, value => setBranch(Number(value)))}{choice('Parent unit', 'unit-parent', draft.parent, parents, setParent)}</>}</div></div>
        <div><div className="u7g">{field('callsign')}{field('icon')}{field('teamspeakGroup')}{field('discordRoleId')}</div></div>
    </>;
    const remove = creating ? null : <div><button type="button" className="gx" disabled={!!deleteReason} onClick={onDelete}><i className="mi">delete_outline</i>Delete unit</button>{deleteReason ? <span>{deleteReason}</span> : null}</div>;
    const action = creating ? 'Add unit' : 'Save';
    if (phone) return <Sheet title={creating ? 'New unit' : 'Unit'} onBack={onCancel} footer={<><BusyButton busy={pending} spin={saving} type="button" className={`gd wide${valid ? '' : ' off'}`} disabled={!valid} onClick={() => onSubmit(draft)}>{action}</BusyButton><button type="button" className="gb wide" onClick={onCancel}>Cancel</button></>}>
        <div className="u7q"><div className="u7p">{body}</div>{remove ? <div style={{ marginTop: 18 }}>{remove}</div> : null}</div>
    </Sheet>;
    const submit = (event: FormEvent) => { event.preventDefault(); if (valid && !pending) onSubmit(draft); };
    return <form className="pn u7p" aria-label={creating ? 'New unit' : `Edit ${editing.name}`} onSubmit={submit}>
        {body}
        <div className="u7f">{remove}<span className="f" /><button type="button" className="gb" onClick={onCancel}>Cancel</button><BusyButton busy={pending} spin={saving} type="submit" className={`gd${valid ? '' : ' off'}`} disabled={!valid}>{action}</BusyButton></div>
    </form>;
}
